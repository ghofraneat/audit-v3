// src/services/axios.instance.js
import axios from 'axios';

// ✅ Correction : port 4000, pas de /v1
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Intercepteur REQUEST : injecte le token
api.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) config.headers['Authorization'] = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// Intercepteur RESPONSE : auto-refresh
let isRefreshing = false;
let failedQueue  = [];

function processQueue(error, token = null) {
  failedQueue.forEach(({ resolve, reject }) => {
    error ? reject(error) : resolve(token);
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers['Authorization'] = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshTokenValue = localStorage.getItem('refreshToken');
        if (!refreshTokenValue) throw new Error('No refresh token');

        // ✅ Correction : envoyer refreshToken dans le body
        const { data } = await axios.post(
          `${BASE_URL}/auth/refresh`,
          { refreshToken: refreshTokenValue }
        );

        // ✅ Correction : data.accessToken pas data.data.token
        const newToken = data.accessToken;
        localStorage.setItem('accessToken',  newToken);
        localStorage.setItem('refreshToken', data.refreshToken);
        setAccessToken(newToken);
        processQueue(null, newToken);

        originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
        return api(originalRequest);

      } catch (refreshError) {
        processQueue(refreshError, null);
        removeAccessToken();
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.dispatchEvent(new Event('auth:logout'));
        window.location.href = '/auth/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

let _accessToken = null;
export function setAccessToken(token)  { _accessToken = token; }
export function getAccessToken()       { return _accessToken; }
export function removeAccessToken()    { _accessToken = null; }

export default api;