// src/components/PrivateRoute.jsx
// Protection des routes — redirige vers /login si non authentifié
// Supporte aussi la restriction par rôle

import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// ─── Spinner pendant la vérification initiale ─────────────────────────────────
function AuthLoader() {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100vh',
      flexDirection: 'column',
      gap: '1rem',
      fontFamily: 'sans-serif',
      color: '#64748b',
    }}>
      <div style={{
        width: 36,
        height: 36,
        border: '3px solid #e2e8f0',
        borderTop: '3px solid #3b82f6',
        borderRadius: '50%',
        animation: 'spin 0.7s linear infinite',
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <span>Vérification de la session...</span>
    </div>
  );
}

// ─── PrivateRoute ────────────────────────────────────────────────────────────
// Usage : <Route element={<PrivateRoute />}> ... </Route>
export function PrivateRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <AuthLoader />;

  if (!isAuthenticated) {
    // Sauvegarde l'URL cible pour rediriger après login
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

// ─── RoleRoute ───────────────────────────────────────────────────────────────
// Restreint l'accès à certains rôles
// Usage : <Route element={<RoleRoute roles={['ADMIN', 'MANAGER']} />}> ... </Route>
export function RoleRoute({ roles }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <AuthLoader />;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!roles.includes(user?.role)) {
    return <Navigate to="/403" replace />;
  }

  return <Outlet />;
}

