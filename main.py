from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.middleware import SlowAPIMiddleware
from sql_agent import query_database
from database import get_db, engine
from db_manager import DatabaseManager
from models import DatabaseConnection, QueryLog, Base
from security import validate_query
from datetime import datetime
from typing import List, Optional
import uuid
import os

# Create tables if they don't exist
Base.metadata.create_all(bind=engine)

# ── Rate limiter (10 requests / minute per IP) ──────────────────────────────
limiter = Limiter(key_func=get_remote_address, default_limits=["100/minute"])

app = FastAPI(
    title="SQL QueryAgent",
    description="Query any database using plain English"
)

# Attach limiter state and middleware
app.state.limiter = limiter
app.add_middleware(SlowAPIMiddleware)

# CORS — restrict to known frontend origin in production, allow all locally
_raw_origins = os.getenv("ALLOWED_ORIGINS", "*")
_allow_origins = [o.strip() for o in _raw_origins.split(",")] if _raw_origins != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _get_client_id(http_request: Request) -> Optional[str]:
    """Read per-browser client workspace ID; never fall back to shared 'user1'."""
    client_id = (http_request.headers.get("X-Client-Id") or "").strip()
    if not client_id or client_id.lower() == "user1" or len(client_id) > 128:
        return None
    return client_id


# ============= REQUEST/RESPONSE MODELS =============

class AddDatabaseRequest(BaseModel):
    db_name: str
    db_type: str  # "mysql", "postgresql", "mssql", "sqlite"
    host: str = "localhost"
    port: int = 3306
    username: str = ""
    password: str = ""
    database: str


class DatabaseInfo(BaseModel):
    id: str
    name: str
    type: str
    host: str
    port: int
    database: str
    username: str
    created_at: str


class QueryRequest(BaseModel):
    query: str
    connection_id: str
    user_id: Optional[str] = None


class QueryResponse(BaseModel):
    success: bool
    result: str
    query: str
    timestamp: str
    executed_sql: Optional[str] = None
    database_name: Optional[str] = None
    database_id: Optional[str] = None
    row_count: Optional[int] = None
    columns: Optional[List[str]] = None
    rows: Optional[List[dict]] = None


# ============= ROUTES =============

@app.get("/")
async def root():
    return {
        "message": "Multi-Database AI Agent API",
        "features": [
            "Connect multiple databases",
            "Query with natural language",
            "View all connected databases",
            "Query history & audit logs"
        ]
    }


@app.get("/api/health")
async def health():
    return {"status": "healthy"}


# ============= DATABASE CONNECTION ENDPOINTS =============

@app.post("/api/databases/add")
async def add_database(
    http_request: Request,
    request: AddDatabaseRequest,
    db: Session = Depends(get_db),
):
    client_id = _get_client_id(http_request)
    if not client_id:
        raise HTTPException(status_code=400, detail="Missing client workspace identifier")

    manager = DatabaseManager(db)
    result = manager.add_database(
        user_id=client_id,
        db_name=request.db_name,
        db_type=request.db_type,
        host=request.host,
        port=request.port,
        username=request.username,
        password=request.password,
        database=request.database
    )
    if not result["success"]:
        return JSONResponse(status_code=400, content=result)
    return result


@app.get("/api/databases/list")
async def list_databases(
    http_request: Request,
    db: Session = Depends(get_db),
):
    client_id = _get_client_id(http_request)
    if not client_id:
        return {
            "user_id": "",
            "total_databases": 0,
            "databases": []
        }

    manager = DatabaseManager(db)
    databases = manager.get_user_databases(client_id)
    return {
        "user_id": client_id,
        "total_databases": len(databases),
        "databases": databases
    }


@app.delete("/api/databases/{connection_id}")
async def delete_database(
    connection_id: str,
    http_request: Request,
    db: Session = Depends(get_db),
):
    client_id = _get_client_id(http_request)
    if not client_id:
        raise HTTPException(status_code=400, detail="Missing client workspace identifier")

    manager = DatabaseManager(db)
    result = manager.delete_connection(connection_id, client_id)
    if not result["success"]:
        raise HTTPException(status_code=404, detail=result["message"])
    return result


# ============= QUERY ENDPOINTS =============

@app.post("/api/query", response_model=QueryResponse)
@limiter.limit("10/minute")  # max 10 queries per minute per IP
async def execute_query(
    request: Request,           # ← slowapi requires this exact name
    query_req: QueryRequest,
    db: Session = Depends(get_db)
):
    client_id = _get_client_id(request)
    if not client_id:
        raise HTTPException(status_code=400, detail="Missing client workspace identifier")

    # ── Security validation ────────────────────────────────────────────────
    check = validate_query(query_req.query)
    if not check["safe"]:
        raise HTTPException(
            status_code=400,
            detail=f"Query blocked: {check['reason']}"
        )

    if not query_req.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty")
    if len(query_req.query) > 500:
        raise HTTPException(status_code=400, detail="Query too long")

    manager = DatabaseManager(db)

    # User-scoped lookup: a client can only query their own active connections.
    try:
        conn_model = manager.get_connection(query_req.connection_id, client_id)
        connection_string = manager.build_connection_string(conn_model)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    response = query_database(
        connection_string=connection_string,
        question=query_req.query,
        expected_db_name=conn_model.database,
        db_type=conn_model.db_type,
        connection_id=conn_model.id
    )

    query_log = QueryLog(
        id=str(uuid.uuid4()),
        user_id=client_id,
        db_connection_id=conn_model.id,
        query_text=query_req.query,
        success=response["success"],
        result=response.get("result", response.get("error", "Unknown error"))
    )
    db.add(query_log)
    db.commit()

    return QueryResponse(
        success=response["success"],
        result=response.get("result", response.get("error", "Unknown error")),
        query=query_req.query,
        timestamp=response.get("timestamp", datetime.now().isoformat()),
        executed_sql=response.get("executed_sql"),
        database_name=response.get("database_name") or conn_model.database,
        database_id=conn_model.id,
        row_count=response.get("row_count"),
        columns=response.get("columns"),
        rows=response.get("rows")
    )


@app.get("/api/query-history")
async def get_query_history(
    http_request: Request,
    db: Session = Depends(get_db),
    limit: int = 20
):
    client_id = _get_client_id(http_request)
    if not client_id:
        return {
            "user_id": "",
            "total_queries": 0,
            "history": []
        }

    logs = db.query(QueryLog).filter(
        QueryLog.user_id == client_id
    ).order_by(QueryLog.executed_at.desc()).limit(limit).all()

    connections = db.query(DatabaseConnection).filter(
        DatabaseConnection.user_id == client_id
    ).all()
    conn_map = {c.id: f"{c.db_name} ({c.database})" for c in connections}

    return {
        "user_id": client_id,
        "total_queries": len(logs),
        "history": [
            {
                "query": log.query_text,
                "success": log.success,
                "timestamp": log.executed_at.isoformat(),
                "database_id": log.db_connection_id,
                "database_name": conn_map.get(log.db_connection_id, "Connected Database")
            }
            for log in logs
        ]
    }


if __name__ == "__main__":
    import uvicorn
    print("🚀 Starting Multi-Database AI Agent backend...")
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
