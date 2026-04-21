// src/services/auth.service.js
import api, { setAccessToken, removeAccessToken } from './axios.instance';

export async function login(email, password) {
  const { data } = await api.post('/auth/login', { email, password });

  // ✅ Correction : data.accessToken pas data.data.token
  setAccessToken(data.accessToken);
  localStorage.setItem('accessToken',  data.accessToken);
  localStorage.setItem('refreshToken', data.refreshToken);

  return { token: data.accessToken, user: data.user };
}

export async function logout() {
  try {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) await api.post('/auth/logout', { refreshToken });
  } finally {
    removeAccessToken();
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
  }
}

export async function refreshToken() {
  try {
    const token = localStorage.getItem('refreshToken');
    if (!token) return null;

    const { data } = await api.post('/auth/refresh', { refreshToken: token });
    setAccessToken(data.accessToken);
    localStorage.setItem('accessToken',  data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    return data.accessToken;
  } catch {
    removeAccessToken();
    return null;
  }
}

export async function getMe() {
  const { data } = await api.get('/auth/me');
  // ✅ Le backend retourne directement l'objet user, pas data.data
  return data;
}

export async function changePassword(currentPassword, newPassword) {
  await api.post('/auth/change-password', { currentPassword, newPassword });
}

