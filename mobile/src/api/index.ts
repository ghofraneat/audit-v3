import axios, { AxiosInstance } from 'axios';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { notifyAuthFailure } from './authSession';

function guessExpoHostIp(): string | null {
  const c = Constants as unknown as {
    expoConfig?: { hostUri?: string; extra?: { apiUrl?: string } };
    expoGoConfig?: { debuggerHost?: string };
    manifest2?: { extra?: { expoClient?: { hostUri?: string } } };
  };

  const hostUri =
    c.expoGoConfig?.debuggerHost ??
    c.expoConfig?.hostUri ??
    c.manifest2?.extra?.expoClient?.hostUri ??
    null;

  if (!hostUri) return null;
  const host = hostUri.split(':')[0];
  if (!host || host === 'localhost' || host === '127.0.0.1') return null;
  return host;
}

function resolveApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  const apiFromExtra = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;
  if (apiFromExtra) return apiFromExtra;

  const host = guessExpoHostIp();
  if (host) return `http://${host}:4000/api`;
  return 'http://localhost:4000/api';
}

const baseURL = resolveApiBaseUrl();

const api: AxiosInstance = axios.create({
  baseURL,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
});

export const tokenStorage = {
  getAccess: async () => SecureStore.getItemAsync('accessToken'),
  setAccess: async (t: string) => SecureStore.setItemAsync('accessToken', t),
  getRefresh: async () => SecureStore.getItemAsync('refreshToken'),
  setRefresh: async (t: string) => SecureStore.setItemAsync('refreshToken', t),
  clearAll: async () => {
    await SecureStore.deleteItemAsync('accessToken');
    await SecureStore.deleteItemAsync('refreshToken');
  },
};

export { setAuthFailureHandler } from './authSession';

api.interceptors.request.use(async (config) => {
  const token = await tokenStorage.getAccess();
  if (token && config.headers) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let isRefreshing = false;
let pendingQueue: Array<{ resolve: (v: string) => void; reject: (e: unknown) => void }> = [];

const processPendingQueue = (error: unknown, token: string | null = null) => {
  pendingQueue.forEach(({ resolve, reject }) => (error ? reject(error) : resolve(token!)));
  pendingQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as { _retry?: boolean; headers?: Record<string, string> };
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = await tokenStorage.getRefresh();
      if (!refreshToken) {
        await tokenStorage.clearAll();
        notifyAuthFailure();
        return Promise.reject(error);
      }
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => pendingQueue.push({ resolve, reject }))
          .then((newToken) => {
            if (originalRequest.headers) originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return api(originalRequest as never);
          });
      }
      isRefreshing = true;
      try {
        const { data } = await axios.post<{ accessToken: string }>(`${baseURL}/auth/refresh`, {
          refreshToken,
        });
        await tokenStorage.setAccess(data.accessToken);
        processPendingQueue(null, data.accessToken);
        if (originalRequest.headers) originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(originalRequest as never);
      } catch (refreshError) {
        processPendingQueue(refreshError, null);
        await tokenStorage.clearAll();
        notifyAuthFailure();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

// ── Types (aligned with frontend/src/api.ts) ──
export type UserRole = 'ADMIN' | 'MANAGER' | 'AUDITEUR' | 'SUPERVISEUR';
export type RequestStatus = 'PENDING' | 'ACCEPTED' | 'REFUSED';
export type ActionStatut = 'OUVERTE' | 'EN_COURS' | 'CLOTUREE';
export type ActionType = 'CORRECTIVE' | 'PREVENTIVE';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
  last_login?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface RegistrationRequest {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  requested_role: UserRole;
  justification?: string;
  status: RequestStatus;
  created_at: string;
  processed_at?: string;
}

export interface Zone {
  id: number;
  name: string;
}

export interface Action {
  id: number;
  description: string;
  type: ActionType;
  statut: ActionStatut;
  responsable: string;
  responsableId: number | null;
  dateLimite: string | null;
  createdAt: string | null;
  overdue: boolean;
  auditType: string;
  zone: string;
  equipement: string;
  commentaire?: string | null;
  refusalReason?: string | null;
  photoUrls?: string[];
  startedAt?: string | null;
  closedAt?: string | null;
}

// ── AUTH ──
export const authApi = {
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const { data } = await api.post<AuthResponse>('/auth/login', { email, password });
    await tokenStorage.setAccess(data.accessToken);
    await tokenStorage.setRefresh(data.refreshToken);
    return data;
  },
  logout: async (): Promise<void> => {
    const refreshToken = await tokenStorage.getRefresh();
    if (refreshToken) await api.post('/auth/logout', { refreshToken }).catch(() => {});
    await tokenStorage.clearAll();
  },
  me: async (): Promise<User> => {
    const { data } = await api.get<User>('/auth/me');
    return data;
  },
  changePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
    await api.post('/auth/change-password', { currentPassword, newPassword });
  },
  forgotPassword: async (email: string): Promise<void> => {
    await api.post('/auth/forgot-password', { email });
  },
  resetPassword: async (email: string, token: string, newPassword: string): Promise<void> => {
    await api.post('/auth/reset-password', { email, token, newPassword });
  },
};

// ── REGISTRATION ──
export const registrationApi = {
  submit: async (payload: {
    first_name: string;
    last_name: string;
    email: string;
    requested_role: UserRole;
    justification?: string;
  }): Promise<void> => {
    await api.post('/registration-requests', payload);
  },
  getAll: async (status?: RequestStatus): Promise<RegistrationRequest[]> => {
    const { data } = await api.get<RegistrationRequest[]>('/registration-requests', {
      params: status ? { status } : {},
    });
    return Array.isArray(data) ? data : [];
  },
  accept: async (id: number): Promise<{ message: string; temporaryPassword: string }> => {
    const { data } = await api.patch(`/registration-requests/${id}/accept`);
    return data;
  },
  refuse: async (id: number): Promise<void> => {
    await api.patch(`/registration-requests/${id}/refuse`);
  },
  resendWelcome: async (id: number): Promise<void> => {
    await api.post(`/registration-requests/${id}/resend-welcome`);
  },
  resendRefusal: async (id: number): Promise<void> => {
    await api.post(`/registration-requests/${id}/resend-refusal`);
  },
};

// ── USERS ──
export const usersApi = {
  getAll: async (): Promise<User[]> => {
    const { data } = await api.get<User[]>('/users');
    return Array.isArray(data) ? data : [];
  },
  update: async (
    id: number,
    payload: Partial<Pick<User, 'name' | 'role' | 'is_active'>>
  ): Promise<User> => {
    const { data } = await api.put<User>(`/users/${id}`, payload);
    return data;
  },
  resetPassword: async (id: number): Promise<{ temporaryPassword: string }> => {
    const { data } = await api.post<{ temporaryPassword: string }>(`/users/${id}/reset-password`);
    return data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/users/${id}`);
  },
  dropdown: async (roles?: string): Promise<{ id: number; name: string; role: string }[]> => {
    const params = roles ? { role: roles } : {};
    const { data } = await api.get('/users/dropdown', { params });
    return data?.users ?? data ?? [];
  },
};

// ── ZONES ──
export const zonesApi = {
  getAll: async (): Promise<Zone[]> => {
    const { data } = await api.get('/zones');
    return data?.zones ?? data ?? [];
  },
};

// ── ACTIONS ──
export const actionsApi = {
  getAll: async (params?: { statut?: ActionStatut; type?: ActionType }): Promise<Action[]> => {
    const { data } = await api.get('/actions', { params });
    return data?.actions ?? data ?? [];
  },
  create: async (payload: {
    description: string;
    type: ActionType;
    responsable_id?: number | null;
    date_limite?: string | null;
    zone?: string | null;
    audit_id?: number | null;
  }): Promise<{ id: number }> => {
    const { data } = await api.post('/actions', payload);
    return data;
  },
  updateStatut: async (id: number, statut: ActionStatut): Promise<void> => {
    await api.patch(`/actions/${id}/statut`, { statut });
  },
  refuser: async (id: number, raison: string): Promise<void> => {
    await api.patch(`/actions/${id}/refuser`, { raison });
  },
  updateCommentaire: async (id: number, commentaire: string): Promise<void> => {
    await api.patch(`/actions/${id}/commentaire`, { commentaire });
  },
  update: async (
    id: number,
    payload: {
      description?: string;
      type?: ActionType;
      responsable_id?: number | null;
      date_limite?: string | null;
      zone?: string | null;
    }
  ): Promise<void> => {
    await api.put(`/actions/${id}`, payload);
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/actions/${id}`);
  },
};

export default api;
