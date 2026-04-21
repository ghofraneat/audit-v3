import type { UserRole } from '../api';
import { TOKENS } from '../theme/tokens';

export type AppVariant = 'admin' | 'manager' | 'auditeur' | 'superviseur';

export type DrawerMenuItem = {
  label: string;
  screen: string;
  /** Ionicons name */
  icon: string;
  badge?: number;
};

export const MANAGER_MENU: DrawerMenuItem[] = [
  { label: 'Dashboard', screen: 'Dashboard', icon: 'grid-outline' },
  { label: 'Missions', screen: 'Missions', icon: 'clipboard-outline' },
  { label: 'Planification', screen: 'Planification', icon: 'calendar-outline' },
  { label: 'Mon Tracker', screen: 'Tracker', icon: 'flash-outline' },
  { label: 'Cartographie', screen: 'Cartographie', icon: 'map-outline' },
  { label: 'Rapports', screen: 'Rapports', icon: 'bar-chart-outline' },
  { label: 'Équipes', screen: 'Equipes', icon: 'people-outline' },
  { label: 'Paramètres', screen: 'Performance', icon: 'settings-outline' },
  { label: 'Politiques', screen: 'Politiques', icon: 'shield-checkmark-outline' },
];

export const AUDITEUR_MENU: DrawerMenuItem[] = [
  { label: 'Mon Planning', screen: 'Planning', icon: 'calendar-outline' },
  { label: 'Mes Audits', screen: 'MesAudits', icon: 'list-outline', badge: 4 },
  { label: 'Gérer Actions', screen: 'Actions', icon: 'checkbox-outline', badge: 2 },
  { label: 'Historique', screen: 'Historique', icon: 'time-outline' },
  { label: 'Rapports & KPIs', screen: 'Rapports', icon: 'stats-chart-outline' },
  { label: 'Commentaires', screen: 'Commentaires', icon: 'chatbubble-outline' },
  { label: 'AuditBot IA', screen: 'AuditBot', icon: 'sparkles-outline' },
];

export const ADMIN_MENU: DrawerMenuItem[] = [
  { label: "Vue d'ensemble", screen: 'AdminDashboard', icon: 'layers-outline' },
  { label: 'Demandes reçues', screen: 'AdminDemandes', icon: 'mail-unread-outline', badge: 3 },
  { label: 'Utilisateurs', screen: 'AdminUsers', icon: 'people-outline' },
  { label: 'Paramètres', screen: 'AdminSettings', icon: 'settings-outline' },
];

export const SUPERVISEUR_MENU: DrawerMenuItem[] = [
  { label: "Vue d'ensemble", screen: 'SupDashboard', icon: 'layers-outline' },
  { label: 'Rapports & KPIs', screen: 'SupRapports', icon: 'stats-chart-outline' },
  { label: "Plan d'Actions", screen: 'SupActions', icon: 'checkbox-outline' },
];

const GRADIENT_BY_ROLE: Record<UserRole, [string, string]> = {
  ADMIN: ['#6366f1', '#9333ea'],
  MANAGER: ['#3b82f6', '#06b6d4'],
  SUPERVISEUR: ['#14b8a6', '#10b981'],
  AUDITEUR: ['#f59e0b', '#ea580c'],
};

export function roleAvatarGradient(role: UserRole | undefined): [string, string] {
  const p = TOKENS.COLORS.PRIMARY;
  const a = TOKENS.COLORS.ACCENT;
  if (!role) return [p, a];
  return GRADIENT_BY_ROLE[role] ?? [p, a];
}

export const SETTINGS_SCREEN_BY_VARIANT: Record<AppVariant, string> = {
  admin: 'AdminSettings',
  manager: 'Performance',
  superviseur: 'SupDashboard',
  auditeur: 'Planning',
};
