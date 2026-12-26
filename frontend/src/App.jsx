import { useState, useEffect } from 'react';
import axios from 'axios';
import DatabasesList from './pages/DatabasesList';
import QueryInterface from './pages/QueryInterface';
import AddDatabase from './pages/AddDatabase';
import {
  API_BASE,
  getAuthToken,
  setAuthToken,
  clearAuthToken,
  registerUnauthorizedHandler,
} from './api';

function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(() => Boolean(getAuthToken()));
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authForm, setAuthForm] = useState({ username: '', password: '' });
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [currentPage, setCurrentPage] = useState('databases');
  const [selectedDbId, setSelectedDbId] = useState(() => {
    return localStorage.getItem('sql_agent_selected_db_id') || '';
  });

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUser(null);
      setSelectedDbId('');
      setCurrentPage('databases');
    });

    const token = getAuthToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }

    axios
      .get(`${API_BASE}/api/auth/me`)
      .then((res) => {
        setUser(res.data);
      })
      .catch(() => {
        clearAuthToken();
        setUser(null);
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await axios.post(`${API_BASE}${endpoint}`, {
        username: authForm.username,
        password: authForm.password,
      });
      setAuthToken(res.data.access_token);
      localStorage.removeItem('sql_agent_selected_db_id');
      setSelectedDbId('');
      setCurrentPage('databases');
      setUser(res.data.user);
      setAuthForm({ username: '', password: '' });
    } catch (err) {
      setAuthError(
        err.response?.data?.detail || 'Authentication failed. Please check your credentials.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await axios.post(`${API_BASE}/api/auth/logout`);
    } catch {
      // Ignore logout network error and clear local session anyway
    }
    clearAuthToken();
    setUser(null);
    setSelectedDbId('');
    setCurrentPage('databases');
  };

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
          {user && (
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
          )}

          {/* Right: AI Connection Status & Account */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div className="sqa-status-pill">
              <span className="sqa-dot-green" />
              <span>AI Agent Ready</span>
            </div>
            {user && (
              <>
                <div className="sqa-status-pill">
                  <span style={{ color: '#F4F4F5' }}>{user.username}</span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="sqa-btn-secondary sqa-btn-sm"
                >
                  Sign out
                </button>
              </>
            )}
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
          {authChecking ? (
            <div className="sqa-section" style={{ textAlign: 'center', color: '#A1A1AA' }}>
              Verifying session...
            </div>
          ) : !user ? (
            <div
              className="sqa-section animate-fade-in"
              style={{ display: 'flex', justifyContent: 'center' }}
            >
              <div className="sqa-panel" style={{ width: '100%', maxWidth: '440px', padding: '28px' }}>
                <h1 className="sqa-page-title" style={{ fontSize: '24px' }}>
                  {authMode === 'register' ? 'Create Account' : 'Sign In'}
                </h1>
                <p className="sqa-page-subtitle" style={{ marginBottom: '20px' }}>
                  {authMode === 'register'
                    ? 'Create a private workspace to connect and query your own databases.'
                    : 'Sign in to access your private database connections.'}
                </p>

                {authError && (
                  <div
                    style={{
                      background: 'rgba(239, 68, 68, 0.10)',
                      border: '1px solid rgba(239, 68, 68, 0.30)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      color: '#F87171',
                      fontSize: '13.5px',
                      marginBottom: '16px',
                    }}
                  >
                    {authError}
                  </div>
                )}

                <form
                  onSubmit={handleAuthSubmit}
                  style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
                >
                  <div>
                    <label className="sqa-field-label">Username</label>
                    <input
                      type="text"
                      value={authForm.username}
                      onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })}
                      placeholder="e.g. sabari"
                      required
                      minLength={3}
                      className="sqa-input"
                    />
                  </div>

                  <div>
                    <label className="sqa-field-label">Password</label>
                    <input
                      type="password"
                      value={authForm.password}
                      onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                      placeholder="At least 6 characters"
                      required
                      minLength={6}
                      className="sqa-input"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="sqa-btn-primary"
                    style={{ marginTop: '6px', width: '100%' }}
                  >
                    {authSubmitting
                      ? 'Please wait...'
                      : authMode === 'register'
                      ? 'Create Account'
                      : 'Sign In'}
                  </button>
                </form>

                <div
                  style={{
                    marginTop: '18px',
                    paddingTop: '16px',
                    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '13.5px',
                    color: '#A1A1AA',
                  }}
                >
                  <span>
                    {authMode === 'register'
                      ? 'Already have an account?'
                      : 'Need a private workspace?'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode(authMode === 'register' ? 'login' : 'register');
                      setAuthError('');
                    }}
                    className="sqa-btn-secondary sqa-btn-sm"
                  >
                    {authMode === 'register' ? 'Sign In' : 'Create Account'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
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
            </>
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
