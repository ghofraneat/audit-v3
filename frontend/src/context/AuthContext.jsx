// src/context/AuthContext.jsx
// Context global — gère l'état d'authentification dans toute l'app

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { login as apiLogin, logout as apiLogout, refreshToken, getMe } from '../services/auth.service';

// ─── Création du context ──────────────────────────────────────────────────────
const AuthContext = createContext(null);

// ─── Provider ────────────────────────────────────────────────────────────────
export function AuthProvider({ children }) {
  const [user,        setUser]        = useState(null);
  const [isLoading,   setIsLoading]   = useState(true);  // true pendant la vérif initiale
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // ── Restauration de session au démarrage de l'app ──
  // Tente un refresh silencieux via le cookie httpOnly
  useEffect(() => {
    async function restoreSession() {
      try {
        const token = await refreshToken();
        if (token) {
          const me = await getMe();
          setUser(me);
          setIsAuthenticated(true);
        }
      } catch {
        // Pas de session active → affiche la page login
      } finally {
        setIsLoading(false);
      }
    }

    restoreSession();
  }, []);

  // ── Écoute l'événement de déconnexion forcée (intercepteur Axios) ──
  useEffect(() => {
    function handleForcedLogout() {
      setUser(null);
      setIsAuthenticated(false);
    }

    window.addEventListener('auth:logout', handleForcedLogout);
    return () => window.removeEventListener('auth:logout', handleForcedLogout);
  }, []);

  // ── Login ──
  const login = useCallback(async (email, password) => {
    const { user: userData } = await apiLogin(email, password);
    setUser(userData);
    setIsAuthenticated(true);
    return userData;
  }, []);

  // ── Logout ──
  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const value = {
    user,
    isLoading,
    isAuthenticated,
    login,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook utilitaire ─────────────────────────────────────────────────────────
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return ctx;
}


