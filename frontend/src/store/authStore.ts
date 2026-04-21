import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type UserRole = 'ADMIN' | 'MANAGER' | 'AUDITEUR' | 'SUPERVISEUR';

export interface User {
  id: number;           // ✅ number — correspond au SERIAL PostgreSQL
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  must_change_password: boolean; // ✅ ajouté — utilisé dans LoginPage
  avatar?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      setAuth: (user, token) => set({ user, token, isAuthenticated: true }),
      logout: () => set({ user: null, token: null, isAuthenticated: false }),
    }),
    {
      name: 'auth-storage', // clé localStorage — persiste au refresh ✅
    }
  )
);


