//src/App.jsx
// Configuration complète du routeur avec routes protégées

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PrivateRoute, RoleRoute } from './components/PrivateRoute';
import LoginPage from './pages/LoginPage';

// ── Pages (à créer selon ton app) ──────────────────────────────────────────
// import DashboardPage       from './pages/DashboardPage';
// import AuditsPage          from './pages/AuditsPage';
// import PlanificationsPage  from './pages/PlanificationsPage';
// import AdminUsersPage      from './pages/AdminUsersPage';

// Placeholder temporaire
const Placeholder = ({ title }) => (
  <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
    <h2>📄 {title}</h2>
    <p style={{ color: '#64748b', marginTop: '0.5rem' }}>Page en construction</p>
  </div>
);

const Page403 = () => (
  <div style={{ padding: '2rem', fontFamily: 'sans-serif', textAlign: 'center' }}>
    <div style={{ fontSize: '3rem' }}>🚫</div>
    <h2>Accès refusé</h2>
    <p style={{ color: '#64748b' }}>Vous n'avez pas les droits pour accéder à cette page.</p>
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>

          {/* ── Route publique ─────────────────────────────────────────── */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/403"   element={<Page403 />} />

          {/* ── Routes privées (tout utilisateur connecté) ─────────────── */}
          <Route element={<PrivateRoute />}>
            <Route path="/dashboard"     element={<Placeholder title="Dashboard" />} />
            <Route path="/audits"        element={<Placeholder title="Mes Audits" />} />
            <Route path="/audits/:id"    element={<Placeholder title="Détail Audit" />} />
            <Route path="/actions"       element={<Placeholder title="Actions" />} />
            <Route path="/alertes"       element={<Placeholder title="Alertes" />} />
            <Route path="/rapports"      element={<Placeholder title="Rapports" />} />
          </Route>

          {/* ── Routes Manager + Admin ──────────────────────────────────── */}
          <Route element={<RoleRoute roles={['MANAGER', 'ADMIN']} />}>
            <Route path="/planifications" element={<Placeholder title="Planifications" />} />
            <Route path="/checklists"     element={<Placeholder title="Checklists" />} />
            <Route path="/equipements"    element={<Placeholder title="Équipements" />} />
            <Route path="/zones"          element={<Placeholder title="Zones" />} />
          </Route>

          {/* ── Routes Admin uniquement ─────────────────────────────────── */}
          <Route element={<RoleRoute roles={['ADMIN']} />}>
            <Route path="/admin/users"   element={<Placeholder title="Gestion Utilisateurs" />} />
          </Route>

          {/* ── Redirections ────────────────────────────────────────────── */}
          <Route path="/"  element={<Navigate to="/dashboard" replace />} />
          <Route path="*"  element={<Navigate to="/dashboard" replace />} />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

