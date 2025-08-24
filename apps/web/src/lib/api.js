'use client';

import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL,
  withCredentials: false, // using header tokens, not cookies
});

// --- Token storage helpers ---
let accessToken = null;
let refreshToken = null;
let refreshInFlight = null; // promise to dedupe concurrent 401s

export function setTokens({ access, refresh }) {
  accessToken = access || null;
  refreshToken = refresh || null;

  if (access) localStorage.setItem('access', access);
  else localStorage.removeItem('access');

  if (refresh) localStorage.setItem('refresh', refresh);
  else localStorage.removeItem('refresh');
}

export function loadTokensFromStorage() {
  const access = localStorage.getItem('access');
  const refresh = localStorage.getItem('refresh');
  accessToken = access;
  refreshToken = refresh;
  return { access, refresh };
}

// Attach Authorization header
api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Refresh flow on 401
async function refreshAccessToken() {
  if (!refreshToken) throw new Error('No refresh token');

  // Deduplicate simultaneous refreshes
  if (!refreshInFlight) {
    refreshInFlight = api
      .post('/auth/jwt/token/refresh/', { refresh: refreshToken })
      .then((res) => {
        const newAccess = res.data.access;
        accessToken = newAccess;
        localStorage.setItem('access', newAccess);
        return newAccess;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;

    // If unauthorized and we have a refresh token, try to refresh once
    if (
      error.response?.status === 401 &&
      !original._retry &&
      refreshToken
    ) {
      original._retry = true;
      try {
        await refreshAccessToken();
        return api(original); // retry original request
      } catch (e) {
        // fall through to logout on failure
      }
    }
    return Promise.reject(error);
  }
);

export default api;
