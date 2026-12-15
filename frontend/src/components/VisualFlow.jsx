import React from 'react';

export default function VisualFlow() {
  return (
    <div style={wrapperStyle}>
      <div style={flowRowStyle}>
        {/* Node 1: Database */}
        <div style={nodeStyle}>
          <div style={iconBadgeStyle}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5" />
              <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3" />
            </svg>
          </div>
          <div style={nodeTextStyle}>
            <span style={nodeTitleStyle}>Database Node</span>
            <span style={nodeSubStyle}>MySQL / Postgres / MSSQL</span>
          </div>
        </div>

        {/* Flow Line 1 */}
        <div style={arrowWrapperStyle}>
          <div style={arrowLineStyle} />
          <span style={arrowBadgeStyle}>SCHEMA &amp; METADATA</span>
        </div>

        {/* Node 2: AI Agent */}
        <div
          style={{
            ...nodeStyle,
            borderColor: 'rgba(16, 185, 129, 0.35)',
            background: 'rgba(16, 185, 129, 0.06)',
          }}
        >
          <div
            style={{
              ...iconBadgeStyle,
              background: 'rgba(16, 185, 129, 0.14)',
              borderColor: 'rgba(16, 185, 129, 0.28)',
              color: '#4ADE80',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="4 17 10 11 4 5" />
              <line x1="12" y1="19" x2="20" y2="19" />
            </svg>
          </div>
          <div style={nodeTextStyle}>
            <span style={{ ...nodeTitleStyle, color: '#F4F4F5' }}>SQL AI Agent</span>
            <span style={{ ...nodeSubStyle, color: '#4ADE80' }}>NL → SQL Translation</span>
          </div>
        </div>

        {/* Flow Line 2 */}
        <div style={arrowWrapperStyle}>
          <div style={arrowLineStyle} />
          <span style={arrowBadgeStyle}>SQL EXECUTION</span>
        </div>

        {/* Node 3: Results */}
        <div style={nodeStyle}>
          <div style={iconBadgeStyle}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18" />
              <path d="M9 21V9" />
            </svg>
          </div>
          <div style={nodeTextStyle}>
            <span style={nodeTitleStyle}>Query Results</span>
            <span style={nodeSubStyle}>Real-time Table / Raw</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const wrapperStyle = {
  width: '100%',
  padding: '18px 20px',
  background: '#09090B',
  borderRadius: '12px',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const flowRowStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  gap: '10px',
  flexWrap: 'wrap',
};

const nodeStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  padding: '10px 14px',
  background: '#0F0F12',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: '10px',
  minWidth: '196px',
  flex: '1 1 196px',
};

const iconBadgeStyle = {
  width: '34px',
  height: '34px',
  borderRadius: '8px',
  background: 'rgba(255, 255, 255, 0.04)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#A1A1AA',
  flexShrink: 0,
};

const nodeTextStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  minWidth: 0,
};

const nodeTitleStyle = {
  fontSize: '13.5px',
  fontWeight: '600',
  color: '#F4F4F5',
  lineHeight: 1.25,
};

const nodeSubStyle = {
  fontSize: '12px',
  color: '#71717A',
  lineHeight: 1.25,
};

const arrowWrapperStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '5px',
  padding: '0 4px',
  minWidth: '104px',
};

const arrowLineStyle = {
  width: '100%',
  height: '1px',
  background: 'rgba(16, 185, 129, 0.35)',
};

const arrowBadgeStyle = {
  fontSize: '10.5px',
  fontWeight: '600',
  letterSpacing: '0.06em',
  color: '#71717A',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
};
