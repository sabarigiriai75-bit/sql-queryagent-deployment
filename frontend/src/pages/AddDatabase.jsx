import React, { useState } from 'react';
import axios from 'axios';
import { API_BASE } from '../api';

const ENGINE_CONFIGS = {
  mysql: { name: 'MySQL', defaultPort: 3306, icon: '🐬' },
  postgresql: { name: 'PostgreSQL', defaultPort: 5432, icon: '🐘' },
  mssql: { name: 'SQL Server', defaultPort: 1433, icon: '🗄️' },
  sqlite: { name: 'SQLite', defaultPort: 0, icon: '📁' }
};

export default function AddDatabase({ onSuccessRedirect, onCancel }) {
  const [formData, setFormData] = useState({
    db_name: '',
    db_type: 'mysql',
    host: 'localhost',
    port: 3306,
    username: 'root',
    password: '',
    database: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'port' ? parseInt(value) || 0 : value
    }));
  };

  const handleEngineChange = (type) => {
    setFormData(prev => ({
      ...prev,
      db_type: type,
      port: ENGINE_CONFIGS[type]?.defaultPort || 3306
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const response = await axios.post(
        `${API_BASE}/api/databases/add`,
        formData
      );
      setMessage({ type: 'success', text: 'Connected: ' + response.data.message });
      if (onSuccessRedirect) {
        setTimeout(onSuccessRedirect, 1000);
      }
    } catch (error) {
      const errorMsg = error.response?.data?.message
        || error.response?.data?.detail
        || 'Connection failed. Please check host, credentials and port.';
      setMessage({
        type: 'error',
        text: errorMsg
      });
    }
    setLoading(false);
  };

  const isSqlite = formData.db_type === 'sqlite';

  return (
    <div style={styles.container} className="sqa-section animate-fade-in">
      <div style={styles.card}>
        <div style={styles.header}>
          <h1 className="sqa-page-title">SQL QueryAgent — Connect Database</h1>
          <p className="sqa-page-subtitle">Connect a database to your SQL QueryAgent.</p>
        </div>

        {message && (
          <div
            style={{
              ...styles.messageBox,
              borderColor: message.type === 'success' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)',
              background: message.type === 'success' ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
              color: message.type === 'success' ? '#4ADE80' : '#F87171',
            }}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form} autoComplete="off">
          {/* Selectable Engine Cards */}
          <div>
            <label className="sqa-field-label">Database Engine</label>
            <div style={styles.engineChoiceGrid}>
              {['mysql', 'postgresql', 'mssql'].map(engKey => {
                const cfg = ENGINE_CONFIGS[engKey];
                const isSelected = formData.db_type === engKey;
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
                        color: isSelected ? '#4ADE80' : '#A1A1AA',
                      }}
                    >
                      {cfg.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="sqa-field-label">Connection Display Name *</label>
            <input
              type="text"
              name="db_name"
              value={formData.db_name}
              onChange={handleChange}
              placeholder="e.g. Office Management Database"
              autoComplete="off"
              required
              className="sqa-input"
            />
          </div>

          {!isSqlite && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                <div>
                  <label className="sqa-field-label">Host / Server Address *</label>
                  <input
                    type="text"
                    name="host"
                    value={formData.host}
                    onChange={handleChange}
                    placeholder="localhost"
                    autoComplete="off"
                    required
                    className="sqa-input"
                  />
                </div>
                <div>
                  <label className="sqa-field-label">Port *</label>
                  <input
                    type="number"
                    name="port"
                    value={formData.port}
                    onChange={handleChange}
                    autoComplete="off"
                    required
                    className="sqa-input"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="sqa-field-label">Username *</label>
                  <input
                    type="text"
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    placeholder="root"
                    autoComplete="off"
                    required
                    className="sqa-input"
                  />
                </div>
                <div>
                  <label className="sqa-field-label">Password</label>
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    className="sqa-input"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="sqa-field-label">
              {isSqlite ? 'SQLite File Path / Name *' : 'Database Name *'}
            </label>
            <input
              type="text"
              name="database"
              value={formData.database}
              onChange={handleChange}
              placeholder={isSqlite ? 'e.g., college.db' : 'e.g., office_management_db'}
              autoComplete="off"
              required
              className="sqa-input"
            />
          </div>

          <div style={styles.footerActions}>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="sqa-btn-secondary"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={loading}
              className="sqa-btn-primary"
            >
              {loading ? 'Testing Connection...' : 'Test & Add Database'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: '640px',
    background: '#0F0F12',
    border: '1px solid rgba(255, 255, 255, 0.10)',
    borderRadius: '16px',
    padding: '30px',
    boxShadow: '0 20px 44px rgba(0, 0, 0, 0.75)',
  },
  header: {
    marginBottom: '24px',
  },
  messageBox: {
    padding: '12px 14px',
    borderRadius: '8px',
    border: '1px solid',
    fontSize: '13.5px',
    marginBottom: '16px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  engineChoiceGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '10px',
  },
  footerActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
    marginTop: '10px',
    paddingTop: '18px',
    borderTop: '1px solid rgba(255, 255, 255, 0.06)',
  },
};
