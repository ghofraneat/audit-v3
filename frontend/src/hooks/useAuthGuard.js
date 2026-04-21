// src/hooks/useAuthGuard.js
// Hooks utilitaires pour vérifier les droits dans les composants

import { useAuth } from '../context/AuthContext';

/**
 * Vérifie si l'utilisateur a l'un des rôles autorisés
 *
 * Usage :
 *   const canCreate = useHasRole(['ADMIN', 'MANAGER']);
 *   if (!canCreate) return null;
 */
export function useHasRole(allowedRoles) {
  const { user } = useAuth();
  if (!user) return false;
  return allowedRoles.includes(user.role);
}

/**
 * Retourne true si l'utilisateur est ADMIN
 */
export function useIsAdmin() {
  return useHasRole(['ADMIN']);
}

/**
 * Retourne true si l'utilisateur peut gérer (ADMIN ou MANAGER)
 */
export function useIsManager() {
  return useHasRole(['ADMIN', 'MANAGER']);
}

/**
 * Retourne true si c'est un auditeur
 */
export function useIsAuditeur() {
  return useHasRole(['AUDITEUR']);
}


