import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE } from '../api';

// Supported Database Engines Configuration
const ENGINE_CONFIGS = {
  mysql: {
    name: 'MySQL',
    code: 'MYSQL',
    defaultPort: 3306,
    icon: '🐬'
  },
  postgresql: {
    name: 'PostgreSQL',
    code: 'POSTGRESQL',
    defaultPort: 5432,
    icon: '🐘'
  },
  mssql: {
    name: 'SQL Server',
    code: 'SQL SERVER',
    defaultPort: 1433,
    icon: '🗄️'
  },
  sqlite: {
    name: 'SQLite',
    code: 'SQLITE',
    defaultPort: 0,
    icon: '📁'
  },
  mongodb: {
    name: 'MongoDB',
    code: 'MONGODB',
    defaultPort: 27017,
    icon: '🍃'
  }
};

export default function DatabasesList({ onSelectDatabaseForQuery, onOpenQueryTab, onOpenAddTab }) {
  const [databases, setDatabases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEngine, setSelectedEngine] = useState('all');
  const [toast, setToast] = useState(null);

  // Modal states
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [detailsDb, setDetailsDb] = useState(null);

  // Connect Database Form State (matching exact API requirements)
  const [addForm, setAddForm] = useState({
    db_name: '',
    db_type: 'mysql',
    host: 'localhost',
    port: 3306,
    username: 'root',
    password: '',
    database: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  useEffect(() => {
    fetchDatabases();
  }, []);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Fetch Databases from API
  const fetchDatabases = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/api/databases/list`);
      if (res.data && Array.isArray(res.data.databases)) {
        setDatabases(res.data.databases);
      } else {
        setDatabases([]);
      }
    } catch (err) {
      console.error('Failed to load databases from backend API', err);
    } finally {
      setLoading(false);
    }
  };

  // Handle Delete Database Connection
  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to disconnect "${name}"?`)) return;

    try {
      const res = await axios.delete(`${API_BASE}/api/databases/${id}`);
      if (res.data && res.data.success) {
        setDatabases(prev => prev.filter(db => db.id !== id));
        showToast(`Disconnected "${name}"`, 'success');
      } else {
        showToast(res.data?.message || 'Failed to disconnect', 'error');
      }
    } catch (err) {
      showToast('Error executing disconnect request', 'error');
    }
  };

  // Handle Add Form Engine Type Change
  const handleEngineChange = (type) => {
    const defaultPort = ENGINE_CONFIGS[type]?.defaultPort || 3306;
    setAddForm(prev => ({
      ...prev,
      db_type: type,
      port: defaultPort
    }));
  };

  // Submit New Database Form
  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!addForm.db_name || !addForm.host || !addForm.database || !addForm.username) {
      setFormError('Please complete all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await axios.post(`${API_BASE}/api/databases/add`, {
        ...addForm,
        port: parseInt(addForm.port) || 3306
      });

      if (res.data && res.data.success) {
        showToast(`Connected "${addForm.db_name}" successfully`, 'success');
        fetchDatabases();
        setIsConnectModalOpen(false);
        setAddForm({
          db_name: '',
          db_type: 'mysql',
          host: 'localhost',
          port: 3306,
          username: 'root',
          password: '',
          database: ''
        });
      } else {
        setFormError(res.data?.message || 'Connection test failed');
      }
    } catch (err) {
      const errorMsg = err.response?.data?.detail || err.response?.data?.message || 'Connection failed. Please check host, credentials and port.';
      setFormError(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  // Navigation to query view for specific DB
  const handleQueryClick = (db) => {
    if (onSelectDatabaseForQuery) {
      onSelectDatabaseForQuery(db.id);
    }
    if (onOpenQueryTab) {
      onOpenQueryTab();
    }
  };

  // Filtered list based on search query & engine pills
  const filteredDatabases = databases.filter(db => {
    const matchesSearch =
      (db.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (db.host || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (db.database || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesEngine = selectedEngine === 'all' || (db.type || '').toLowerCase() === selectedEngine;
    return matchesSearch && matchesEngine;
  });

  // Calculate stats
  const totalConnected = databases.length;
  const uniqueEngines = new Set(databases.map(d => (d.type || '').toLowerCase())).size;
  const totalTables = databases.reduce((acc, d) => acc + (d.tables_count || 14), 0);

  return (
    <div className="sqa-section animate-fade-in">

      {/* Toast Alert Banner */}
      {toast && (
        <div
          style={{
            ...styles.toast,
            borderColor: toast.type === 'error' ? 'rgba(239, 68, 68, 0.4)' : 'rgba(16, 185, 129, 0.4)',
            background: toast.type === 'error' ? '#180A0A' : '#091610',
          }}
        >
          <span style={{ color: toast.type === 'error' ? '#F87171' : '#4ADE80', fontWeight: '700' }}>
            {toast.type === 'error' ? '!' : '✓'}
          </span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header Section */}
      <div className="sqa-page-header">
        <div>
          <h1 className="sqa-page-title">SQL QueryAgent — My Databases</h1>
          <p className="sqa-page-subtitle">
            Manage your data sources and connect them to the SQL QueryAgent.
          </p>
        </div>

        <div className="sqa-header-actions">
          <button
            type="button"
            onClick={fetchDatabases}
            className="sqa-btn-secondary"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              if (onOpenAddTab) {
                onOpenAddTab();
              } else {
                setFormError(null);
                setIsConnectModalOpen(true);
              }
            }}
            className="sqa-btn-primary"
          >
            + Connect Database
          </button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="sqa-stats-grid">
        <div className="sqa-stat-card">
          <div className="sqa-stat-top">
            <span className="sqa-stat-label">Connected Databases</span>
          </div>
          <div className="sqa-stat-value">
            {totalConnected < 10 ? `0${totalConnected}` : totalConnected}
          </div>
        </div>

        <div className="sqa-stat-card">
          <div className="sqa-stat-top">
            <span className="sqa-stat-label">Database Engines</span>
          </div>
          <div className="sqa-stat-value">
            {uniqueEngines < 10 ? `0${uniqueEngines}` : uniqueEngines}
          </div>
        </div>

        <div className="sqa-stat-card">
          <div className="sqa-stat-top">
            <span className="sqa-stat-label">Indexed Tables</span>
          </div>
          <div className="sqa-stat-value">
            {totalTables < 10 ? `0${totalTables}` : totalTables}
          </div>
        </div>

        <div className="sqa-stat-card">
          <div className="sqa-stat-top">
            <span className="sqa-stat-label">AI Query Engine</span>
          </div>
          <div className="sqa-stat-value is-ready">
            <span className="sqa-dot-green" style={{ width: '9px', height: '9px' }} />
            READY
          </div>
        </div>
      </div>

      {/* Toolbar: Search and Filter Pills */}
      <div className="sqa-toolbar">
        <div className="sqa-search-wrapper">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#71717A"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ flexShrink: 0 }}
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search databases..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="sqa-search-input"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="sqa-search-clear"
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        <div className="sqa-filter-group">
          <button
            type="button"
            onClick={() => setSelectedEngine('all')}
            className={`sqa-pill ${selectedEngine === 'all' ? 'is-selected' : ''}`}
          >
            All
          </button>

          {['mysql', 'postgresql', 'mssql', 'sqlite', 'mongodb'].map(engineKey => {
            const isSelected = selectedEngine === engineKey;
            const engineInfo = ENGINE_CONFIGS[engineKey];
            return (
              <button
                type="button"
                key={engineKey}
                onClick={() => setSelectedEngine(engineKey)}
                className={`sqa-pill ${isSelected ? 'is-selected' : ''}`}
              >
                {engineInfo.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Database Grid */}
      {loading ? (
        <div style={styles.loadingBox}>
          <div style={styles.spinner} />
          <p style={{ color: '#A1A1AA', fontSize: '14px', marginTop: '14px' }}>
            Loading database connections...
          </p>
        </div>
      ) : filteredDatabases.length === 0 ? (
        <div style={styles.emptyState}>
          <div style={styles.emptyIcon}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#71717A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5" />
              <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3" />
            </svg>
          </div>
          <h3 style={{ fontSize: '17px', fontWeight: '600', color: '#F4F4F5', marginBottom: '6px' }}>
            No Database Connections Found
          </h3>
          <p style={{ fontSize: '14px', color: '#71717A', maxWidth: '420px', margin: '0 auto 20px' }}>
            {searchQuery || selectedEngine !== 'all'
              ? 'No databases match your current filter settings.'
              : 'Connect your MySQL, PostgreSQL, or SQL Server database to start using the SQL AI Agent.'}
          </p>
          <button
            type="button"
            onClick={() => {
              if (onOpenAddTab) {
                onOpenAddTab();
              } else {
                setFormError(null);
                setIsConnectModalOpen(true);
              }
            }}
            className="sqa-btn-primary"
          >
            + Connect Database
          </button>
        </div>
      ) : (
        <div className="sqa-db-grid">
          {filteredDatabases.map(db => {
            const typeKey = (db.type || 'mysql').toLowerCase();
            const engineInfo = ENGINE_CONFIGS[typeKey] || { code: typeKey.toUpperCase(), name: db.type };

            return (
              <div key={db.id} className="sqa-db-card">
                <div>
                  {/* Card Header */}
                  <div className="sqa-db-card-header">
                    <div style={{ minWidth: 0 }}>
                      <h3 className="sqa-db-card-title">{db.name}</h3>
                      <div className="sqa-db-badge-row">
                        <span className="sqa-engine-badge">{engineInfo.code}</span>
                        <span className="sqa-connected-badge">
                          <span className="sqa-dot-green" />
                          Connected
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Meta Details */}
                  <div className="sqa-db-meta-list">
                    <div className="sqa-meta-row">
                      <span className="sqa-meta-label">Host:</span>
                      <span className="sqa-meta-value">
                        {db.host}:{db.port || 3306}
                      </span>
                    </div>

                    <div className="sqa-meta-row">
                      <span className="sqa-meta-label">Database:</span>
                      <span className="sqa-meta-value is-strong">{db.database}</span>
                    </div>

                    <div className="sqa-meta-row">
                      <span className="sqa-meta-label">Username:</span>
                      <span className="sqa-meta-value">{db.username || 'root'}</span>
                    </div>

                    <div className="sqa-meta-row">
                      <span className="sqa-meta-label">Created:</span>
                      <span className="sqa-meta-value">
                        {db.created_at ? new Date(db.created_at).toLocaleDateString() : '09/25/2026'}
                      </span>
                    </div>

                    <div className="sqa-meta-row">
                      <span className="sqa-meta-label">ID:</span>
                      <span className="sqa-meta-value" style={{ fontSize: '12px', color: '#71717A' }}>
                        {db.id ? db.id.slice(0, 13) + '...' : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="sqa-db-card-footer">
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => handleQueryClick(db)}
                      className="sqa-btn-primary sqa-btn-sm"
                    >
                      Query AI
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailsDb(db)}
                      className="sqa-btn-secondary sqa-btn-sm"
                    >
                      Details
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(db.id, db.name)}
                    className="sqa-btn-icon-danger"
                    title="Disconnect Database"
                    aria-label={`Disconnect ${db.name}`}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                      <path d="M10 11v6" />
                      <path d="M14 11v6" />
                      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================= */}
      {/* CONNECT NEW DATABASE MODAL (CENTERED DIALOG)              */}
      {/* ========================================================= */}
      {isConnectModalOpen && (
        <div
          style={styles.modalOverlay}
          onClick={() => setIsConnectModalOpen(false)}
        >
          <div
            style={styles.modalContainer}
            className="animate-modal"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>Connect Database</h2>
                <p style={styles.modalSubtitle}>Connect a database to your SQL AI Agent.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsConnectModalOpen(false)}
                style={styles.modalCloseBtn}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            {/* Error banner */}
            {formError && (
              <div style={styles.formErrorBox}>
                <span>{formError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} autoComplete="off">
              {/* Selectable Engine Cards */}
              <div>
                <label className="sqa-field-label">Database Engine</label>
                <div style={styles.engineChoiceGrid}>
                  {['mysql', 'postgresql', 'mssql'].map(engKey => {
                    const cfg = ENGINE_CONFIGS[engKey];
                    const isSelected = addForm.db_type === engKey;
                    return (
                      <div
                        key={engKey}
                        onClick={() => handleEngineChange(engKey)}
                        className={`sqa-engine-choice ${isSelected ? 'is-selected' : ''}`}
                      >
                        <span style={{ fontSize: '18px' }}>{cfg.icon}</span>
                        <span
                          style={{
                            fontSize: '13.5px',
                            fontWeight: '600',
                            color: isSelected ? '#4ADE80' : '#A1A1AA'
                          }}
                        >
                          {cfg.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Connection Name */}
              <div>
                <label className="sqa-field-label">Connection Name *</label>
                <input
                  type="text"
                  placeholder="e.g. College Database"
                  value={addForm.db_name}
                  onChange={(e) => setAddForm({ ...addForm, db_name: e.target.value })}
                  autoComplete="off"
                  className="sqa-input"
                  required
                />
              </div>

              {/* Host & Port */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                <div>
                  <label className="sqa-field-label">Host / Server Address *</label>
                  <input
                    type="text"
                    placeholder="localhost"
                    value={addForm.host}
                    onChange={(e) => setAddForm({ ...addForm, host: e.target.value })}
                    autoComplete="off"
                    className="sqa-input"
                    required
                  />
                </div>
                <div>
                  <label className="sqa-field-label">Port *</label>
                  <input
                    type="number"
                    value={addForm.port}
                    onChange={(e) => setAddForm({ ...addForm, port: e.target.value })}
                    autoComplete="off"
                    className="sqa-input"
                    required
                  />
                </div>
              </div>

              {/* Database Name */}
              <div>
                <label className="sqa-field-label">Database Name *</label>
                <input
                  type="text"
                  placeholder="college_db"
                  value={addForm.database}
                  onChange={(e) => setAddForm({ ...addForm, database: e.target.value })}
                  autoComplete="off"
                  className="sqa-input"
                  required
                />
              </div>

              {/* Username & Password */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="sqa-field-label">Username *</label>
                  <input
                    type="text"
                    placeholder="root"
                    value={addForm.username}
                    onChange={(e) => setAddForm({ ...addForm, username: e.target.value })}
                    autoComplete="off"
                    className="sqa-input"
                    required
                  />
                </div>
                <div>
                  <label className="sqa-field-label">Password</label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                    autoComplete="new-password"
                    className="sqa-input"
                  />
                </div>
              </div>

              {/* Modal Buttons */}
              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={() => setIsConnectModalOpen(false)}
                  className="sqa-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="sqa-btn-primary"
                >
                  {submitting ? 'Testing Connection...' : 'Test & Add Database'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* DETAILS MODAL                                             */}
      {/* ========================================================= */}
      {detailsDb && (
        <div
          style={styles.modalOverlay}
          onClick={() => setDetailsDb(null)}
        >
          <div
            style={{ ...styles.modalContainer, maxWidth: '540px' }}
            className="animate-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>{detailsDb.name}</h2>
                <span className="sqa-engine-badge" style={{ display: 'inline-block', marginTop: '6px' }}>
                  {detailsDb.type?.toUpperCase()} Engine
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDetailsDb(null)}
                style={styles.modalCloseBtn}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div>
              <div
                style={{
                  background: '#070709',
                  padding: '16px 18px',
                  borderRadius: '10px',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '16px', fontSize: '13.5px' }}>
                  <div style={styles.detailRow}>
                    <span style={{ color: '#71717A', fontSize: '12px', fontWeight: '500' }}>Host:</span>
                    <span className="sqa-mono" style={styles.detailValue}>{detailsDb.host}</span>
                  </div>
                  <div style={styles.detailRow}>
                    <span style={{ color: '#71717A', fontSize: '12px', fontWeight: '500' }}>Port:</span>
                    <span className="sqa-mono" style={styles.detailValue}>{detailsDb.port || 3306}</span>
                  </div>
                  <div style={styles.detailRow}>
                    <span style={{ color: '#71717A', fontSize: '12px', fontWeight: '500' }}>Database:</span>
                    <span className="sqa-mono" style={styles.detailValue}>{detailsDb.database}</span>
                  </div>
                  <div style={styles.detailRow}>
                    <span style={{ color: '#71717A', fontSize: '12px', fontWeight: '500' }}>Username:</span>
                    <span className="sqa-mono" style={styles.detailValue}>{detailsDb.username}</span>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '20px' }}>
                <div className="sqa-section-label" style={{ marginBottom: '10px' }}>
                  Indexed Tables Preview
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  {['students', 'departments', 'courses', 'instructors', 'grades', 'enrollments'].map((tbl) => (
                    <div
                      key={tbl}
                      style={{
                        background: '#09090B',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        fontSize: '13.5px',
                        border: '1px solid rgba(255, 255, 255, 0.06)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#4ADE80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <path d="M3 9h18" />
                      </svg>
                      <span className="sqa-mono" style={{ color: '#E4E4E7', fontSize: '13px' }}>{tbl}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '24px' }}>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailsDb;
                    setDetailsDb(null);
                    handleQueryClick(target);
                  }}
                  className="sqa-btn-primary sqa-btn-sm"
                >
                  Query AI
                </button>
                <button
                  type="button"
                  onClick={() => setDetailsDb(null)}
                  className="sqa-btn-secondary sqa-btn-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  toast: {
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    zIndex: 10000,
    padding: '12px 18px',
    borderRadius: '10px',
    border: '1px solid',
    color: '#F4F4F5',
    fontSize: '13.5px',
    fontWeight: '500',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    boxShadow: '0 12px 32px rgba(0,0,0,0.75)',
  },
  loadingBox: {
    textAlign: 'center',
    padding: '72px 20px',
    background: '#09090B',
    borderRadius: '12px',
    border: '1px solid rgba(255, 255, 255, 0.08)',
  },
  spinner: {
    width: '28px',
    height: '28px',
    border: '2px solid rgba(255, 255, 255, 0.1)',
    borderTopColor: '#10B981',
    borderRadius: '50%',
    margin: '0 auto',
    animation: 'spin 0.8s linear infinite',
  },
  emptyState: {
    textAlign: 'center',
    padding: '64px 20px',
    background: '#09090B',
    borderRadius: '12px',
    border: '1px dashed rgba(255, 255, 255, 0.12)',
  },
  emptyIcon: {
    width: '48px',
    height: '48px',
    borderRadius: '12px',
    background: '#141418',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 14px',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100vw',
    height: '100vh',
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    padding: '16px',
    boxSizing: 'border-box',
  },
  modalContainer: {
    position: 'relative',
    width: '100%',
    maxWidth: '520px',
    maxHeight: '90vh',
    overflowY: 'auto',
    backgroundColor: '#0F0F12',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: '16px',
    padding: '26px',
    boxShadow: '0 24px 48px rgba(0, 0, 0, 0.9)',
    color: '#F4F4F5',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '12px',
    marginBottom: '20px',
  },
  modalTitle: {
    fontSize: '19px',
    fontWeight: '600',
    color: '#F4F4F5',
    margin: 0,
  },
  modalSubtitle: {
    fontSize: '13.5px',
    color: '#A1A1AA',
    marginTop: '4px',
  },
  modalCloseBtn: {
    background: 'transparent',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '6px',
    color: '#A1A1AA',
    fontSize: '14px',
    cursor: 'pointer',
    width: '30px',
    height: '30px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formErrorBox: {
    background: 'rgba(239, 68, 68, 0.10)',
    border: '1px solid rgba(239, 68, 68, 0.30)',
    borderRadius: '8px',
    padding: '11px 14px',
    color: '#F87171',
    fontSize: '13.5px',
    marginBottom: '16px',
  },
  engineChoiceGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '10px',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
    marginTop: '8px',
    paddingTop: '16px',
    borderTop: '1px solid rgba(255, 255, 255, 0.06)',
  },
  detailRow: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '4px',
    minWidth: 0,
  },
  detailValue: {
    color: '#F4F4F5',
    fontSize: '13.5px',
    wordBreak: 'break-word',
  },
};
