import axios from 'axios';

// Central API base URL — reads from VITE_API_BASE_URL env var (set at build time).
// Falls back to localhost:8000 for local development.
const raw = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

// Render exposes the host without a scheme; add https:// if needed.
export const API_BASE = raw.startsWith('http') ? raw : `https://${raw}`;

export const AUTH_TOKEN_KEY = 'sql_agent_auth_token';

export function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY) || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  }
}

export function clearAuthToken() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem('sql_agent_selected_db_id');
}

let unauthorizedCallback = null;

export function registerUnauthorizedHandler(cb) {
  unauthorizedCallback = cb;
}

axios.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error?.config?.url || '';
    const isAuthEndpoint = url.includes('/api/auth/login') || url.includes('/api/auth/register');
    if (error?.response?.status === 401 && !isAuthEndpoint) {
      clearAuthToken();
      if (unauthorizedCallback) {
        unauthorizedCallback();
      }
    }
    return Promise.reject(error);
  }
);
