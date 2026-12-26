import { useState } from 'react';
import DatabasesList from './pages/DatabasesList';
import QueryInterface from './pages/QueryInterface';
import AddDatabase from './pages/AddDatabase';

function App() {
  const [currentPage, setCurrentPage] = useState('databases');
  const [selectedDbId, setSelectedDbId] = useState(() => {
    return localStorage.getItem('sql_agent_selected_db_id') || '';
  });

  const handleSelectDbForQuery = (dbId) => {
    setSelectedDbId(dbId);
    if (dbId) {
      localStorage.setItem('sql_agent_selected_db_id', dbId);
    }
    setCurrentPage('query');
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        backgroundColor: '#000000',
        color: '#F4F4F5',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* TOP NAVIGATION BAR */}
      <nav className="sqa-navbar">
        <div className="page-container sqa-navbar-inner">
          {/* Left: Branding (text only, no logo/symbol) */}
          <div className="sqa-brand">
            <h2 className="sqa-brand-title">SQL QueryAgent</h2>
            <div className="sqa-brand-subtitle">
              Query Any Database in Plain English
            </div>
          </div>

          {/* Center: Minimal Navigation */}
          <div className="sqa-nav-tabs" role="navigation" aria-label="Primary">
            <button
              type="button"
              onClick={() => setCurrentPage('databases')}
              className={`sqa-nav-tab ${
                currentPage === 'databases' || currentPage === 'add' ? 'is-active' : ''
              }`}
            >
              Databases
            </button>

            <button
              type="button"
              onClick={() => setCurrentPage('query')}
              className={`sqa-nav-tab ${currentPage === 'query' ? 'is-active' : ''}`}
            >
              Natural Language Query
            </button>
          </div>

          {/* Right: AI Connection Status */}
          <div className="sqa-status-pill">
            <span className="sqa-dot-green" />
            <span>AI Agent Ready</span>
          </div>
        </div>
      </nav>

      {/* MAIN VIEWPORT CONTENT */}
      <main
        style={{
          flex: 1,
          width: '100%',
          backgroundColor: '#000000',
        }}
      >
        <div className="page-container">
          {currentPage === 'databases' && (
            <DatabasesList
              onSelectDatabaseForQuery={handleSelectDbForQuery}
              onOpenQueryTab={() => setCurrentPage('query')}
              onOpenAddTab={() => setCurrentPage('add')}
            />
          )}

          {currentPage === 'add' && (
            <AddDatabase
              onSuccessRedirect={(newConnId) => {
                if (newConnId) {
                  handleSelectDbForQuery(newConnId);
                } else {
                  setCurrentPage('databases');
                }
              }}
              onCancel={() => setCurrentPage('databases')}
            />
          )}

          {currentPage === 'query' && (
            <QueryInterface
              selectedDbId={selectedDbId}
              onSelectDb={(id) => {
                setSelectedDbId(id);
                if (id) {
                  localStorage.setItem('sql_agent_selected_db_id', id);
                }
              }}
            />
          )}
        </div>
      </main>

      {/* MINIMAL PRODUCT FOOTER */}
      <footer className="sqa-footer">
        <div
          className="page-container"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            SQL QueryAgent — Query Any Database in Plain English | Built by Sabari
          </div>
          <div>Powered by FastAPI + React + AI</div>
        </div>
      </footer>
    </div>
  );
}

export default App;
