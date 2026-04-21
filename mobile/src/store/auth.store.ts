// src/store/auth.store.ts
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { authApi, tokenStorage, type User } from '../api';

const BIO_KEY = 'biometricsEnabled';

export type { User };

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isHydrating: boolean;
  biometricsEnabled: boolean;
  setAuth: (user: User, accessToken: string) => void;
  setUser: (user: User | null) => void;
  setBiometrics: (enabled: boolean) => void;
  hydrate: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isHydrating: true,
  biometricsEnabled: false,

  setAuth: (user, accessToken) => {
    set({ user, token: accessToken, isAuthenticated: true });
  },

  setUser: (user) => set({ user, isAuthenticated: !!user }),

  setBiometrics: (enabled) => {
    void AsyncStorage.setItem(BIO_KEY, enabled ? '1' : '0');
    set({ biometricsEnabled: enabled });
  },

  hydrate: async () => {
    set({ isHydrating: true });
    try {
      const bio = await AsyncStorage.getItem(BIO_KEY);
      set({ biometricsEnabled: bio === '1' });

      const access = await SecureStore.getItemAsync('accessToken');
      if (!access) {
        set({ user: null, token: null, isAuthenticated: false, isHydrating: false });
        return;
      }

      // ── Timeout 5s pour éviter blocage si serveur inaccessible ──
      const userResult = await Promise.race([
        authApi.me(),
        new Promise<null>((_, reject) =>
          setTimeout(() => reject(new Error('timeout')), 5000)
        ),
      ]);

      if (userResult) {
        set({ user: userResult as User, token: access, isAuthenticated: true });
      } else {
        set({ user: null, token: null, isAuthenticated: false });
      }
    } catch (e) {
      console.warn('[AuthStore] hydrate échoué:', e);
      // Ne pas clearAll si timeout — token toujours valide
      const isTimeout = (e as Error)?.message === 'timeout';
      if (!isTimeout) {
        await tokenStorage.clearAll();
      }
      set({ user: null, token: null, isAuthenticated: false });
    } finally {
      set({ isHydrating: false });
    }
  },

  logout: async () => {
    try { await authApi.logout(); } catch { /* ignore */ }
    set({ user: null, token: null, isAuthenticated: false });
  },
}));