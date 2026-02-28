// ============================================================
//  src/api.ts  —  Frontend HTTP client
// ============================================================

import axios, { AxiosInstance } from 'axios';

// ─────────────────────────────────────────
//  Instance Axios — Vite utilise import.meta.env
// ─────────────────────────────────────────
const api: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000/api',
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
});

// ─────────────────────────────────────────
//  Stockage tokens
// ─────────────────────────────────────────
export const tokenStorage = {
  getAccess:  ()          => localStorage.getItem('accessToken'),
  setAccess:  (t: string) => localStorage.setItem('accessToken', t),
  getRefresh: ()          => localStorage.getItem('refreshToken'),
  setRefresh: (t: string) => localStorage.setItem('refreshToken', t),
  clearAll:   ()          => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
  },
};

// ─────────────────────────────────────────
//  Intercepteur REQUEST — injecte le JWT
// ─────────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccess();
  if (token && config.headers) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

// ─────────────────────────────────────────
//  Intercepteur RESPONSE — refresh silencieux
// ─────────────────────────────────────────
let isRefreshing = false;
let pendingQueue: Array<{ resolve: (v: string) => void; reject: (e: unknown) => void }> = [];

const processPendingQueue = (error: unknown, token: string | null = null) => {
  pendingQueue.forEach(({ resolve, reject }) =>
    error ? reject(error) : resolve(token!)
  );
  pendingQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as any;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = tokenStorage.getRefresh();

      if (!refreshToken) {
        tokenStorage.clearAll();
        window.location.href = '/auth/login';
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((newToken) => {
          originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
          return api(originalRequest);
        });
      }

      isRefreshing = true;

      try {
        const { data } = await axios.post(
          `${import.meta.env.VITE_API_URL || 'http://localhost:4000/api'}/auth/refresh`,
          { refreshToken }
        );
        tokenStorage.setAccess(data.accessToken);
        processPendingQueue(null, data.accessToken);
        originalRequest.headers['Authorization'] = `Bearer ${data.accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        processPendingQueue(refreshError, null);
        tokenStorage.clearAll();
        window.location.href = '/auth/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// ─────────────────────────────────────────
//  Types
// ─────────────────────────────────────────
export type UserRole     = 'ADMIN' | 'MANAGER' | 'AUDITEUR' | 'SUPERVISEUR';
export type RequestStatus = 'PENDING' | 'ACCEPTED' | 'REFUSED';

export interface User {
  id:                   number;
  name:                 string;
  email:                string;
  role:                 UserRole;
  is_active:            boolean;
  must_change_password: boolean;
}

export interface AuthResponse {
  accessToken:  string;
  refreshToken: string;
  user:         User;
}

export interface RegistrationRequest {
  id:             number;
  first_name:     string;
  last_name:      string;
  email:          string;
  requested_role: UserRole;
  justification?: string;
  status:         RequestStatus;
  created_at:     string;
  processed_at?:  string;
}

// ─────────────────────────────────────────
//  AUTH
// ─────────────────────────────────────────
export const authApi = {
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const { data } = await api.post<AuthResponse>('/auth/login', { email, password });
    tokenStorage.setAccess(data.accessToken);
    tokenStorage.setRefresh(data.refreshToken);
    return data;
  },

  logout: async (): Promise<void> => {
    const refreshToken = tokenStorage.getRefresh();
    if (refreshToken) {
      await api.post('/auth/logout', { refreshToken }).catch(() => {});
    }
    tokenStorage.clearAll();
  },

  me: async (): Promise<User> => {
    const { data } = await api.get<User>('/auth/me');
    return data;
  },

  changePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
    await api.post('/auth/change-password', { currentPassword, newPassword });
  },
};

// ─────────────────────────────────────────
//  REGISTRATION REQUESTS
// ─────────────────────────────────────────
export const registrationApi = {
  submit: async (payload: {
    first_name:     string;
    last_name:      string;
    email:          string;
    requested_role: UserRole;
    justification?: string;
  }): Promise<void> => {
    await api.post('/registration-requests', payload);
  },

  getAll: async (status?: RequestStatus): Promise<RegistrationRequest[]> => {
    const params = status ? { status } : {};
    const { data } = await api.get<RegistrationRequest[]>('/registration-requests', { params });
    return data;
  },

  accept: async (id: number): Promise<{ message: string; temporaryPassword: string }> => {
    const { data } = await api.patch(`/registration-requests/${id}/accept`);
    return data;
  },

  refuse: async (id: number): Promise<void> => {
    await api.patch(`/registration-requests/${id}/refuse`);
  },
};

// ─────────────────────────────────────────
//  USERS
// ─────────────────────────────────────────
export const usersApi = {
  getAll: async (): Promise<User[]> => {
    const { data } = await api.get<User[]>('/users');
    return data;
  },

  update: async (id: number, payload: Partial<Pick<User, 'role' | 'is_active'>>): Promise<User> => {
    const { data } = await api.put<User>(`/users/${id}`, payload);
    return data;
  },
};

export default api;