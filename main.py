from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from sqlalchemy.orm import Session
from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.middleware import SlowAPIMiddleware
from sql_agent import query_database
from database import get_db, engine
from db_manager import DatabaseManager
from models import DatabaseConnection, QueryLog, User, UserSession, Base
from security import validate_query
from datetime import datetime, timedelta
from typing import List, Optional
import hashlib
import hmac
import secrets
import re
import uuid
import os

# Create tables if they don't exist
Base.metadata.create_all(bind=engine)

# ── Rate limiter ─────────────────────────────────────────────────────────────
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


# ============= AUTHENTICATION HELPERS =============

bearer_scheme = HTTPBearer(auto_error=False)
SESSION_TTL_DAYS = 7
USERNAME_PATTERN = re.compile(r"^[a-z0-9._@-]{3,50}$")


def _hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200_000)
    return f"{salt.hex()}${digest.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt_hex, digest_hex = stored_hash.split("$", 1)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200_000)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _create_session(db: Session, user_id: str) -> str:
    raw_token = secrets.token_urlsafe(32)
    session = UserSession(
        token_hash=_hash_token(raw_token),
        user_id=user_id,
        expires_at=datetime.utcnow() + timedelta(days=SESSION_TTL_DAYS),
    )
    db.add(session)
    db.commit()
    return raw_token


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Authentication required")

    token_hash = _hash_token(credentials.credentials)
    session = db.query(UserSession).filter(UserSession.token_hash == token_hash).first()
    if not session or session.expires_at <= datetime.utcnow():
        if session:
            db.delete(session)
            db.commit()
        raise HTTPException(status_code=401, detail="Invalid or expired session")

    user = db.query(User).filter(User.id == session.user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid session user")
    return user


# ============= REQUEST/RESPONSE MODELS =============

class AuthRequest(BaseModel):
    username: str
    password: str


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


# ============= AUTHENTICATION ENDPOINTS =============

@app.post("/api/auth/register")
async def register(auth_req: AuthRequest, db: Session = Depends(get_db)):
    username = (auth_req.username or "").strip().lower()
    password = auth_req.password or ""

    if not USERNAME_PATTERN.match(username):
        raise HTTPException(
            status_code=400,
            detail="Username must be 3-50 characters (letters, numbers, ., _, @, -).",
        )
    if len(password) < 6:
        raise HTTPException(
            status_code=400,
            detail="Password must be at least 6 characters long.",
        )

    existing = db.query(User).filter(User.username == username).first()
    if existing:
        raise HTTPException(status_code=409, detail="Username is already taken.")

    user = User(
        id=str(uuid.uuid4()),
        username=username,
        password_hash=_hash_password(password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = _create_session(db, user.id)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user.id, "username": user.username},
    }


@app.post("/api/auth/login")
async def login(auth_req: AuthRequest, db: Session = Depends(get_db)):
    username = (auth_req.username or "").strip().lower()
    password = auth_req.password or ""

    user = db.query(User).filter(User.username == username).first()
    if not user or not _verify_password(password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password.")

    token = _create_session(db, user.id)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user.id, "username": user.username},
    }


@app.post("/api/auth/logout")
async def logout(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    if credentials and credentials.credentials:
        token_hash = _hash_token(credentials.credentials)
        session = db.query(UserSession).filter(UserSession.token_hash == token_hash).first()
        if session:
            db.delete(session)
            db.commit()
    return {"success": True}


@app.get("/api/auth/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return {"id": current_user.id, "username": current_user.username}


# ============= DATABASE CONNECTION ENDPOINTS =============

@app.post("/api/databases/add")
async def add_database(
    request: AddDatabaseRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    manager = DatabaseManager(db)
    result = manager.add_database(
        user_id=current_user.id,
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
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    manager = DatabaseManager(db)
    databases = manager.get_user_databases(current_user.id)
    return {
        "user_id": current_user.id,
        "total_databases": len(databases),
        "databases": databases
    }


@app.delete("/api/databases/{connection_id}")
async def delete_database(
    connection_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    manager = DatabaseManager(db)
    result = manager.delete_connection(connection_id, current_user.id)
    if not result["success"]:
        raise HTTPException(status_code=404, detail=result["message"])
    return result


# ============= QUERY ENDPOINTS =============

@app.post("/api/query", response_model=QueryResponse)
@limiter.limit("10/minute")  # max 10 queries per minute per IP
async def execute_query(
    request: Request,           # ← slowapi requires this exact name
    query_req: QueryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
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

    # Verified user-scoped lookup: a user can only query their own active connections.
    try:
        conn_model = manager.get_connection(query_req.connection_id, current_user.id)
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
        user_id=current_user.id,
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
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    limit: int = 20
):
    logs = db.query(QueryLog).filter(
        QueryLog.user_id == current_user.id
    ).order_by(QueryLog.executed_at.desc()).limit(limit).all()

    connections = db.query(DatabaseConnection).filter(
        DatabaseConnection.user_id == current_user.id
    ).all()
    conn_map = {c.id: f"{c.db_name} ({c.database})" for c in connections}

    return {
        "user_id": current_user.id,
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
