import axios from 'axios';

// Central API base URL — reads from VITE_API_BASE_URL env var (set at build time).
// Falls back to localhost:8000 for local development.
const raw = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

// Render exposes the host without a scheme; add https:// if needed.
export const API_BASE = raw.startsWith('http') ? raw : `https://${raw}`;

const CLIENT_ID_KEY = 'sql_agent_client_id';

export function getClientId() {
  let id = localStorage.getItem(CLIENT_ID_KEY);
  if (!id) {
    id = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(CLIENT_ID_KEY, id);
  }
  return id;
}

axios.interceptors.request.use((config) => {
  config.headers = config.headers || {};
  config.headers['X-Client-Id'] = getClientId();
  return config;
});
