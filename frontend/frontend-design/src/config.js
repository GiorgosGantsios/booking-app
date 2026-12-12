// Single source of truth for where the API lives.
//
// create-react-app inlines REACT_APP_* at build time. The Docker image builds
// with REACT_APP_API_BASE_URL=/api, a same-origin path nginx reverse-proxies to
// the backend container; `npm start` falls back to the local dev backend.
export const API_BASE_URL =
  process.env.REACT_APP_API_BASE_URL || 'http://localhost:8000';
