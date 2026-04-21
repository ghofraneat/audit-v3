import React, { useEffect } from 'react';
import { Routes, Route, Navigate, BrowserRouter } from 'react-router-dom';
import { useThemeStore } from '../store/themeStore';
import { useAuthStore } from '../store/authStore';

import { AuthLayout }        from '../layouts/AuthLayout';
import { AdminLayout }       from '../layouts/AdminLayout';
import { ManagerLayout }     from '../layouts/ManagerLayout';
import { AuditeurLayout }    from '../layouts/AuditeurLayout';
import { SuperviseurLayout } from '../layouts/SuperviseurLayout';

import { LoginPage }           from '../pages/auth/LoginPage';
import { RegisterRequestPage } from '../pages/auth/RegisterRequestPage';
import { DemandeStatusPage }   from '../pages/auth/DemandeStatusPage';
import { ChangePasswordPage }  from '../pages/auth/ChangePasswordPage';
import { ForgotPasswordPage }  from '../pages/auth/ForgotPasswordPage'; // ✅
import { ResetPasswordPage }   from '../pages/auth/ResetPasswordPage';  // ✅

import { AdminDashboard }  from '../pages/admin/AdminDashboard';
import { AdminDemandes }   from '../pages/admin/AdminDemandes';
import { AdminUsers }      from '../pages/admin/AdminUsers';
import { AdminSettings }   from '../pages/admin/AdminSettings';

import { Dashboard360 }    from '../pages/manager/Dashboard360';
import { MissionsModule }  from '../pages/manager/MissionsModule';
import { Cartographie }    from '../pages/manager/Cartographie';
import { Planification }   from '../pages/manager/Planification';
import { AuditorTracker }  from '../pages/manager/AuditorTracker';
import { PlanActions }     from '../pages/manager/PlanActions';
import { Avancement }      from '../pages/manager/Avancement';
import { Equipes }         from '../pages/manager/equipes';
import { PropositionsIA }  from '../pages/manager/PropositionsIA';
import { Rapports }        from '../pages/manager/Rapports';
import { Historique }      from '../pages/manager/Historique';
import { PerformanceIA }   from '../pages/manager/PerformanceIA';
import { PolitiquesManager } from '../pages/manager/politiques';   // ✅
import { ManagerSettings }   from '../pages/manager/ManagerSettings'; // ✅

import { AuditeurPlanning }     from '../pages/auditeur/AuditeurPlanning';
import { MesAudits }            from '../pages/auditeur/MesAudits';
import { ChecklistPage }        from '../pages/auditeur/ChecklistPage';
import { GererActions }         from '../pages/auditeur/GererActions';
import { HistoriqueAuditeur }   from '../pages/auditeur/HistoriqueAuditeur';
import { RapportsAuditeur }     from '../pages/auditeur/RapportsAuditeur';
import { CommentairesAuditeur } from '../pages/auditeur/CommentairesAuditeur';

import { SuperviseurDashboard }   from '../pages/superviseur/SuperviseurDashboard';
import { RapportsSuperviseur }    from '../pages/superviseur/RapportsSuperviseur';
import { PlanActionsSuperviseur } from '../pages/superviseur/PlanActionsSuperviseur';

interface ProtectedProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

const ProtectedRoute: React.FC<ProtectedProps> = ({ children, allowedRoles }) => {
  const { user, token } = useAuthStore();
  if (!token || !user) return <Navigate to="/auth/login" replace />;
  if (user.must_change_password) return <Navigate to="/auth/change-password" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role))
    return <Navigate to="/auth/login" replace />;
  return <>{children}</>;
};

export default function App() {
  const { isDarkMode } = useThemeStore();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
  }, [isDarkMode]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/auth/login" replace />} />

        {/* ── Auth (public) ── */}
        <Route path="/auth" element={<AuthLayout />}>
          <Route path="login"           element={<LoginPage />} />
          <Route path="register"        element={<RegisterRequestPage />} />
          <Route path="status"          element={<DemandeStatusPage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} /> {/* ✅ */}
          <Route path="reset-password"  element={<ResetPasswordPage />} />  {/* ✅ */}
        </Route>

        {/* ── Admin ── */}
        <Route path="/admin" element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <AdminLayout />
          </ProtectedRoute>
        }>
          <Route index            element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="demandes"  element={<AdminDemandes />} />
          <Route path="users"     element={<AdminUsers />} />
          <Route path="settings"  element={<AdminSettings />} />
        </Route>

        {/* ── Manager ── */}
        <Route path="/manager" element={
          <ProtectedRoute allowedRoles={['MANAGER']}>
            <ManagerLayout />
          </ProtectedRoute>
        }>
          <Route index                element={<Navigate to="/manager/dashboard" replace />} />
          <Route path="dashboard"     element={<Dashboard360 />} />
          <Route path="missions"      element={<MissionsModule />} />
          <Route path="cartographie"  element={<Cartographie />} />
          <Route path="planification" element={<Planification />} />
          <Route path="rapports"      element={<Rapports />} />
          <Route path="tracker"       element={<AuditorTracker />} />
          <Route path="actions"       element={<PlanActions />} />
          <Route path="avancement"    element={<Avancement />} />
          <Route path="commentaires"  element={<Equipes />} />
          <Route path="equipes"       element={<Equipes />} />
          <Route path="propositions"  element={<PropositionsIA />} />
          <Route path="historique"    element={<Historique />} />
          <Route path="performance"   element={<PerformanceIA />} />
          <Route path="politiques"    element={<PolitiquesManager />} /> {/* ✅ */}
          <Route path="settings"      element={<ManagerSettings />} />   {/* ✅ */}
        </Route>

        {/* ── Auditeur ── */}
        <Route path="/auditeur" element={
          <ProtectedRoute allowedRoles={['AUDITEUR']}>
            <AuditeurLayout />
          </ProtectedRoute>
        }>
          <Route index                      element={<Navigate to="/auditeur/planning" replace />} />
          <Route path="planning"            element={<AuditeurPlanning />} />
          <Route path="audits"              element={<MesAudits />} />
          <Route path="audit/:id/checklist" element={<ChecklistPage />} />
          <Route path="actions"             element={<GererActions />} />
          <Route path="historique"          element={<HistoriqueAuditeur />} />
          <Route path="rapports"            element={<RapportsAuditeur />} />
          <Route path="commentaires"        element={<CommentairesAuditeur />} />
        </Route>

        {/* ── Superviseur ── */}
        <Route path="/superviseur" element={
          <ProtectedRoute allowedRoles={['SUPERVISEUR']}>
            <SuperviseurLayout />
          </ProtectedRoute>
        }>
          <Route index            element={<Navigate to="/superviseur/dashboard" replace />} />
          <Route path="dashboard" element={<SuperviseurDashboard />} />
          <Route path="rapports"  element={<RapportsSuperviseur />} />
          <Route path="actions"   element={<PlanActionsSuperviseur />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}