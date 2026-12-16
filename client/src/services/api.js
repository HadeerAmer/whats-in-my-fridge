// Axios instance used by every page. Requests go to /api, which Vite forwards to the
// Express server in development. The JWT (if any) is attached automatically.
import axios from 'axios';

export const TOKEN_KEY = 'fridge_token';

const api = axios.create({ baseURL: '/api', timeout: 15000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Lets AuthContext log the user out when the server says the token is no longer valid.
let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY) && onUnauthorized) {
      onUnauthorized();
    }
    return Promise.reject(error);
  },
);

// Human-readable message from an Axios error ({ error } from our API, or a network problem).
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.error) return error.response.data.error;
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
  if (error?.request && !error.response) return 'Cannot reach the server. Is the backend running?';
  return fallback;
}

// Field errors ({ fields: { email: '...' } }) from a 400/409 response.
export function getFieldErrors(error) {
  return error?.response?.data?.fields || {};
}

export default api;
