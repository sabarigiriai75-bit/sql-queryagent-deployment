import React, { useState, useEffect } from 'react';
import axios from 'axios';
import VisualFlow from '../components/VisualFlow';
import { API_BASE } from '../api';

export default function QueryInterface({ selectedDbId, onSelectDb }) {
  const [databases, setDatabases] = useState([]);
  const [selectedDb, setSelectedDb] = useState(() => {
    return selectedDbId || localStorage.getItem('sql_agent_selected_db_id') || '';
  });
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [copiedSql, setCopiedSql] = useState(false);
  const [activeTab, setActiveTab] = useState('table'); // 'table' | 'text'

  useEffect(() => {
    fetchDatabases();
    fetchHistory();
  }, []);

  useEffect(() => {
    if (selectedDbId && selectedDbId !== selectedDb) {
      setSelectedDb(selectedDbId);
      localStorage.setItem('sql_agent_selected_db_id', selectedDbId);
    }
  }, [selectedDbId]);

  const fetchDatabases = async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/databases/list`);
      if (res.data && Array.isArray(res.data.databases)) {
        const list = res.data.databases;
        setDatabases(list);

        // Determine correct database selection without silent fallback to sample DB
        const targetId = selectedDb || selectedDbId || localStorage.getItem('sql_agent_selected_db_id');
        const found = list.find((d) => d.id === targetId);

        if (found) {
          setSelectedDb(found.id);
        } else if (list.length > 0) {
          // If no previous selection, prioritize college_database or first MySQL database
          const preferred =
            list.find((d) => d.database === 'college_database') ||
            list.find((d) => d.type === 'mysql') ||
            list[0];
          setSelectedDb(preferred.id);
          localStorage.setItem('sql_agent_selected_db_id', preferred.id);
          if (onSelectDb) onSelectDb(preferred.id);
        } else {
          setSelectedDb('');
          localStorage.removeItem('sql_agent_selected_db_id');
          if (onSelectDb) onSelectDb('');
        }
      }
    } catch (err) {
      console.error('Failed to load database list', err);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/query-history`);
      if (res.data && Array.isArray(res.data.history)) {
        setHistory(res.data.history);
      }
    } catch (err) {
      console.error('Failed to load query history', err);
    }
  };

  const handleDatabaseChange = (e) => {
    const newId = e.target.value;
    setSelectedDb(newId);
    localStorage.setItem('sql_agent_selected_db_id', newId);
    if (onSelectDb) onSelectDb(newId);
  };

  const handleQuery = async (customQuery) => {
    const qToRun = (customQuery || query).trim();
    if (!selectedDb) {
      alert('Please select a database connection first.');
      return;
    }
    if (!qToRun) {
      alert('Please enter a natural language question.');
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const res = await axios.post(`${API_BASE}/api/query`, {
        query: qToRun,
        connection_id: selectedDb,
      });
      setResult(res.data);
      fetchHistory();
    } catch (err) {
      const errorDetail =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        'Failed to execute query on backend';
      setResult({
        success: false,
        result: errorDetail,
        error: errorDetail,
        query: qToRun,
        timestamp: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  const exampleQuestions = [
    'Show the total number of students in each department, sorted from highest to lowest.',
    'List CSE students with CGPA above 8.5',
    'How many students are in the database?',
    'Show top 5 students ordered by CGPA descending',
    'How many employees are in each department?',
    'Show all employees in the Finance department',
    'Show employees earning more than 70000',
  ];

  const currentDbObj = databases.find((d) => d.id === selectedDb);

  return (
    <div className="sqa-section animate-fade-in">
      {/* Heading */}
      <div className="sqa-page-header">
        <div>
          <h1 className="sqa-page-title">SQL QueryAgent</h1>
          <p className="sqa-page-subtitle">
            Ask questions in natural language. Let SQL QueryAgent inspect your real schema and
            execute accurate read-only SQL queries.
          </p>
        </div>

        {/* AI Status Indicators */}
        <div className="sqa-header-actions">
          <span className="sqa-status-pill">
            <span className="sqa-dot-green" />
            AI Agent Ready
          </span>
          <span className="sqa-status-pill">
            <span
              className="sqa-dot-green"
              style={{ backgroundColor: currentDbObj ? '#10B981' : '#71717A' }}
            />
            <span>
              Connected Target:{' '}
              <strong style={{ color: '#F4F4F5', fontWeight: '600' }}>
                {currentDbObj ? currentDbObj.name : 'None'}
              </strong>
            </span>
          </span>
        </div>
      </div>

      {/* Main Grid */}
      <div className="sqa-query-grid">
        {/* LEFT COLUMN: Input & Result Flow */}
        <div style={styles.column}>
          {/* Database Selector Card */}
          <div className="sqa-panel">
            <div style={styles.cardHeaderRow}>
              <label className="sqa-section-label">Select Database Target</label>
              {currentDbObj && (
                <span className="sqa-mono" style={{ fontSize: '12px', color: '#4ADE80', fontWeight: '500' }}>
                  ● Target ID: {currentDbObj.id.slice(0, 8)}...
                </span>
              )}
            </div>

            {databases.length === 0 ? (
              <div style={styles.noDbWarning}>
                <span>No active databases connected. Please connect a database first.</span>
              </div>
            ) : (
              <select
                value={selectedDb}
                onChange={handleDatabaseChange}
                className="sqa-select"
              >
                {databases.map((db) => (
                  <option key={db.id} value={db.id}>
                    {db.name} — [{db.type?.toUpperCase()}] {db.host}:
                    {db.port || (db.type === 'mysql' ? 3306 : '')}/{db.database}
                  </option>
                ))}
              </select>
            )}

            {/* Active Target Summary Strip */}
            {currentDbObj && (
              <div style={styles.activeTargetCard}>
                <div style={styles.activeTargetRow}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span className="sqa-connected-badge">
                      <span className="sqa-dot-green" />
                      Active Target
                    </span>
                    <strong style={{ color: '#F4F4F5', fontSize: '14.5px', fontWeight: '600' }}>
                      {currentDbObj.name}
                    </strong>
                    <span className="sqa-engine-badge">{currentDbObj.type?.toUpperCase()}</span>
                  </div>
                  <div className="sqa-mono" style={{ fontSize: '12.5px', color: '#A1A1AA' }}>
                    {currentDbObj.host}:
                    {currentDbObj.port || (currentDbObj.type === 'mysql' ? 3306 : '')}/
                    {currentDbObj.database}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Question Input Composer */}
          <div className="sqa-panel">
            <div style={styles.cardHeaderRow}>
              <label className="sqa-section-label">What would you like to know?</label>
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  style={styles.clearPromptBtn}
                >
                  Clear
                </button>
              )}
            </div>
            <textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={databases.length === 0}
              placeholder="e.g. Show the total number of students in each department, sorted from highest to lowest..."
              rows={4}
              className="sqa-textarea"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleQuery();
                }
              }}
            />

            <div style={styles.inputFooterRow}>
              <span style={{ fontSize: '12.5px', color: '#71717A' }}>
                Press <kbd style={styles.kbd}>Enter</kbd> to run · <kbd style={styles.kbd}>Shift + Enter</kbd> for new line
              </span>

              <button
                type="button"
                onClick={() => handleQuery()}
                disabled={loading || databases.length === 0}
                className="sqa-btn-primary"
              >
                {loading ? (
                  <>
                    <span style={styles.btnSpinner} />
                    Executing on Target DB...
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                    Run Query
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Visual AI Node Flow Banner */}
          <VisualFlow />

          {/* STEP-BY-STEP AI RESULT DISPLAY */}
          {result && (
            <div style={styles.resultContainer} className="animate-fade-in">
              {/* Step 1: User Question */}
              <div className="sqa-panel">
                <div style={styles.stepHeaderRow}>
                  <span style={styles.stepTag}>01 · User Question</span>
                  {result.database_name && (
                    <span className="sqa-mono" style={{ fontSize: '12px', color: '#4ADE80' }}>
                      Target: {result.database_name}
                    </span>
                  )}
                </div>
                <p style={styles.stepQuestionText}>"{result.query || query}"</p>
              </div>

              <div style={styles.stepConnector} aria-hidden="true" />

              {/* Step 2: AI Understanding & Database Verification */}
              <div className="sqa-panel">
                <span style={styles.stepTag}>02 · Database &amp; Intent Verification</span>
                <p style={styles.stepDetailText}>
                  {result.success
                    ? `Verified connection to database "${
                        result.database_name || currentDbObj?.database
                      }". Natural language question translated into valid read-only SQL matching real schema.`
                    : `Database or schema validation stopped execution: ${
                        result.error || 'Execution halted.'
                      }`}
                </p>
              </div>

              <div style={styles.stepConnector} aria-hidden="true" />

              {/* Step 3: Generated SQL Block */}
              <div className="sqa-panel">
                <div style={styles.stepHeaderRow}>
                  <span style={styles.stepTag}>03 · Generated SQL</span>
                  {result.executed_sql && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(result.executed_sql)}
                      className="sqa-btn-secondary sqa-btn-sm"
                      style={{ padding: '4px 10px', fontSize: '12px' }}
                    >
                      {copiedSql ? '✓ Copied' : 'Copy SQL'}
                    </button>
                  )}
                </div>

                <div style={styles.sqlCodeBlock}>
                  <code className="sqa-mono" style={{ fontSize: '13.5px', lineHeight: '1.6' }}>
                    {result.executed_sql ||
                      (result.success
                        ? '-- SQL not available'
                        : '-- No SQL generated (query generation or validation stopped)')}
                  </code>
                </div>
              </div>

              <div style={styles.stepConnector} aria-hidden="true" />

              {/* Step 4: Query Execution Results */}
              <div className="sqa-panel">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px',
                    marginBottom: '14px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span style={styles.stepTag}>04 · Query Result</span>
                    {result.success && result.row_count !== undefined && (
                      <span className="sqa-connected-badge">
                        {result.row_count} {result.row_count === 1 ? 'record' : 'records'} returned
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {result.rows && result.rows.length > 0 && (
                      <div style={styles.viewSwitchGroup}>
                        <button
                          type="button"
                          onClick={() => setActiveTab('table')}
                          style={{
                            ...styles.viewTabBtn,
                            background: activeTab === 'table' ? '#18181B' : 'transparent',
                            color: activeTab === 'table' ? '#F4F4F5' : '#71717A',
                          }}
                        >
                          Table
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('text')}
                          style={{
                            ...styles.viewTabBtn,
                            background: activeTab === 'text' ? '#18181B' : 'transparent',
                            color: activeTab === 'text' ? '#F4F4F5' : '#71717A',
                          }}
                        >
                          Raw
                        </button>
                      </div>
                    )}
                    <span className="sqa-mono" style={{ fontSize: '12px', color: '#71717A' }}>
                      {new Date(result.timestamp || Date.now()).toLocaleTimeString()}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    background: result.success ? '#070709' : 'rgba(239, 68, 68, 0.06)',
                    border: `1px solid ${
                      result.success ? 'rgba(255, 255, 255, 0.08)' : 'rgba(239, 68, 68, 0.28)'
                    }`,
                    borderRadius: '10px',
                    padding: result.success && activeTab === 'table' && result.rows?.length > 0 ? '0' : '14px 16px',
                    overflow: 'hidden',
                    minWidth: 0,
                  }}
                >
                  {result.success ? (
                    activeTab === 'table' && result.rows && result.rows.length > 0 ? (
                      <div style={styles.tableScrollWrapper}>
                        <table className="sqa-table">
                          <thead>
                            <tr>
                              {result.columns.map((col) => (
                                <th key={col}>{col}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {result.rows.map((row, rIdx) => (
                              <tr key={rIdx}>
                                {result.columns.map((col) => (
                                  <td key={col}>
                                    {row[col] !== null && row[col] !== undefined ? (
                                      String(row[col])
                                    ) : (
                                      <span style={{ color: '#52525B', fontStyle: 'italic' }}>NULL</span>
                                    )}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <pre className="sqa-mono" style={styles.rawOutputCode}>{result.result}</pre>
                    )
                  ) : (
                    <div style={{ color: '#F87171', fontSize: '13.5px', lineHeight: '1.6' }}>
                      <strong>Error:</strong> {result.result || result.error}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Examples & Stats */}
        <div style={styles.column}>
          {/* Example Prompts */}
          <div className="sqa-panel">
            <h3 className="sqa-section-label">Example Questions</h3>
            <p style={{ fontSize: '13px', color: '#71717A', marginTop: '6px', marginBottom: '12px' }}>
              Click any prompt to run on the active database:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {exampleQuestions.map((ex, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => {
                    setQuery(ex);
                    handleQuery(ex);
                  }}
                  className="sqa-example-chip"
                >
                  <span style={{ flex: 1, lineHeight: '1.45' }}>{ex}</span>
                  <span style={{ color: '#4ADE80', fontSize: '13px', flexShrink: 0, marginTop: '1px' }}>→</span>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Stats Card */}
          <div className="sqa-panel">
            <h3 className="sqa-section-label">System Stats</h3>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px',
                marginTop: '12px',
              }}
            >
              <div style={styles.miniStatBox}>
                <div style={styles.miniStatValue}>{databases.length}</div>
                <div style={styles.miniStatLabel}>Databases</div>
              </div>
              <div style={styles.miniStatBox}>
                <div style={styles.miniStatValue}>{history.length}</div>
                <div style={styles.miniStatLabel}>Queries</div>
              </div>
            </div>
          </div>

          {/* Recent Query History */}
          <div className="sqa-panel">
            <h3 className="sqa-section-label">Recent Query History</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
              {history.length === 0 ? (
                <p style={{ fontSize: '13px', color: '#71717A' }}>No queries executed yet.</p>
              ) : (
                history.slice(0, 6).map((item, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => {
                      setQuery(item.query);
                      handleQuery(item.query);
                    }}
                    className="sqa-history-item"
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: '500',
                          color: '#E4E4E7',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.query}
                      </span>
                      <span
                        style={{
                          fontSize: '11px',
                          color: item.success ? '#4ADE80' : '#F87171',
                          background: item.success ? 'rgba(16, 185, 129, 0.10)' : 'rgba(239, 68, 68, 0.10)',
                          padding: '2px 7px',
                          borderRadius: '999px',
                          fontWeight: '600',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {item.success ? 'SUCCESS' : 'FAIL'}
                      </span>
                    </div>
                    {item.database_name && (
                      <div className="sqa-mono" style={{ fontSize: '11.5px', color: '#71717A', marginTop: '5px' }}>
                        DB: {item.database_name}
                      </div>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    minWidth: 0,
  },
  cardHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '10px',
    flexWrap: 'wrap',
  },
  clearPromptBtn: {
    background: 'transparent',
    border: 'none',
    color: '#71717A',
    fontSize: '12.5px',
    fontWeight: '500',
    cursor: 'pointer',
    padding: '2px 4px',
  },
  activeTargetCard: {
    marginTop: '12px',
    padding: '11px 14px',
    background: '#070709',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '8px',
  },
  activeTargetRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '10px',
  },
  inputFooterRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    marginTop: '14px',
  },
  kbd: {
    display: 'inline-block',
    padding: '1px 6px',
    fontSize: '11.5px',
    fontFamily: 'JetBrains Mono, monospace',
    color: '#A1A1AA',
    background: '#141418',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: '4px',
  },
  btnSpinner: {
    width: '13px',
    height: '13px',
    border: '2px solid rgba(4, 19, 11, 0.25)',
    borderTopColor: '#04130B',
    borderRadius: '50%',
    animation: 'spin 0.7s linear infinite',
  },
  noDbWarning: {
    background: 'rgba(245, 158, 11, 0.08)',
    border: '1px solid rgba(245, 158, 11, 0.25)',
    borderRadius: '8px',
    padding: '12px 14px',
    color: '#FBBF24',
    fontSize: '13.5px',
  },
  resultContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0',
    minWidth: 0,
  },
  stepHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '8px',
    flexWrap: 'wrap',
  },
  stepTag: {
    fontSize: '11.5px',
    fontWeight: '700',
    letterSpacing: '0.07em',
    color: '#4ADE80',
    textTransform: 'uppercase',
  },
  stepQuestionText: {
    fontSize: '15.5px',
    fontWeight: '600',
    color: '#F4F4F5',
    marginTop: '4px',
    lineHeight: '1.5',
  },
  stepDetailText: {
    fontSize: '13.5px',
    color: '#A1A1AA',
    marginTop: '6px',
    lineHeight: '1.6',
  },
  stepConnector: {
    width: '1px',
    height: '14px',
    background: 'rgba(16, 185, 129, 0.35)',
    margin: '0 auto',
  },
  sqlCodeBlock: {
    background: '#070709',
    padding: '14px 16px',
    borderRadius: '8px',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    color: '#A7F3D0',
    overflowX: 'auto',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  },
  viewSwitchGroup: {
    display: 'flex',
    gap: '2px',
    background: '#070709',
    padding: '3px',
    borderRadius: '6px',
    border: '1px solid rgba(255, 255, 255, 0.10)',
  },
  viewTabBtn: {
    border: 'none',
    padding: '4px 10px',
    borderRadius: '4px',
    fontSize: '12px',
    cursor: 'pointer',
    fontWeight: '500',
  },
  tableScrollWrapper: {
    width: '100%',
    maxWidth: '100%',
    overflowX: 'auto',
    overflowY: 'auto',
    maxHeight: '440px',
    boxSizing: 'border-box',
  },
  rawOutputCode: {
    fontSize: '13px',
    lineHeight: '1.6',
    color: '#E4E4E7',
    whiteSpace: 'pre-wrap',
    margin: 0,
  },
  miniStatBox: {
    background: '#070709',
    border: '1px solid rgba(255, 255, 255, 0.07)',
    borderRadius: '8px',
    padding: '14px 12px',
    textAlign: 'center',
  },
  miniStatValue: {
    fontSize: '24px',
    fontWeight: '700',
    color: '#F4F4F5',
    lineHeight: 1.15,
    fontVariantNumeric: 'tabular-nums',
  },
  miniStatLabel: {
    fontSize: '11.5px',
    fontWeight: '600',
    color: '#71717A',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    marginTop: '6px',
  },
};
