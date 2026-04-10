// src/middleware/rbac.middleware.js

const { ForbiddenError, UnauthorizedError } = require('../utils/errors');
const logger = require('../utils/logger');

/**
 * RBAC Permissions Map
 * 
 * Définit les permissions pour chaque rôle
 */
const ROLE_PERMISSIONS = {
  SUPER_ADMIN: ['*'], // Tous les permissions
  
  ADMIN: [
    // Users
    'user:read', 'user:write',
    
    // Zones & Lines
    'zone:read', 'zone:write', 'zone:delete',
    'production-line:read', 'production-line:write', 'production-line:delete',
    
    // Test Benches
    'test-bench:read', 'test-bench:write', 'test-bench:delete',
    
    // Templates
    'template:read', 'template:write', 'template:delete',
    
    // Audits
    'audit:read', 'audit:write', 'audit:delete', 'audit:execute',
    
    // Alerts
    'alert:read', 'alert:write', 'alert:manage',
    
    // Reports
    'report:read', 'report:generate',
    
    // Dashboard
    'dashboard:read', 'dashboard:admin',
    
    // Security
    'security:scan', 'security:read'
  ],
  
  TECHNICIAN: [
    // Users (lecture seule propre profil)
    'user:read',
    
    // Zones & Lines (lecture seule)
    'zone:read',
    'production-line:read',
    
    // Test Benches (lecture + modification limitée)
    'test-bench:read', 'test-bench:write',
    
    // Templates (lecture + duplication)
    'template:read',
    
    // Audits (lecture + exécution + écriture)
    'audit:read', 'audit:write', 'audit:execute',
    
    // Alerts (lecture + gestion)
    'alert:read', 'alert:write',
    
    // Reports (lecture)
    'report:read',
    
    // Dashboard
    'dashboard:read'
  ],
  
  CLIENT: [
    // Zones & Lines (lecture seule)
    'zone:read',
    'production-line:read',
    
    // Test Benches (lecture seule)
    'test-bench:read',
    
    // Audits (lecture seule)
    'audit:read',
    
    // Alerts (lecture seule)
    'alert:read',
    
    // Reports (lecture)
    'report:read',
    
    // Dashboard (lecture limitée)
    'dashboard:read'
  ]
};

/**
 * Middleware pour vérifier le rôle utilisateur
 * 
 * @param {...string} allowedRoles - Rôles autorisés
 * @returns {Function} Express middleware
 * 
 * @example
 * router.get('/admin', checkRole('ADMIN', 'SUPER_ADMIN'), handler);
 */
const checkRole = (...allowedRoles) => {
  return (req, res, next) => {
    try {
      // Vérifier que l'utilisateur est authentifié
      if (!req.user) {
        throw new UnauthorizedError('Authentification requise');
      }

      // Vérifier rôle
      if (!allowedRoles.includes(req.user.role)) {
        logger.warn('Accès refusé (rôle insuffisant):', {
          userId: req.user.id,
          userRole: req.user.role,
          requiredRoles: allowedRoles,
          path: req.path
        });

        throw new ForbiddenError(
          `Accès refusé. Rôle requis: ${allowedRoles.join(' ou ')}`
        );
      }

      next();

    } catch (error) {
      next(error);
    }
  };
};

/**
 * Middleware pour vérifier une permission spécifique
 * 
 * @param {string} permission - Permission requise (ex: 'audit:write')
 * @returns {Function} Express middleware
 * 
 * @example
 * router.post('/audits', checkPermission('audit:write'), handler);
 */
const checkPermission = (permission) => {
  return (req, res, next) => {
    try {
      // Vérifier que l'utilisateur est authentifié
      if (!req.user) {
        throw new UnauthorizedError('Authentification requise');
      }

      // Récupérer permissions du rôle
      const userPermissions = ROLE_PERMISSIONS[req.user.role] || [];

      // Vérifier permission (wildcard * = tous)
      const hasPermission = userPermissions.includes('*') || 
                           userPermissions.includes(permission);

      if (!hasPermission) {
        logger.warn('Accès refusé (permission manquante):', {
          userId: req.user.id,
          userRole: req.user.role,
          requiredPermission: permission,
          path: req.path
        });

        throw new ForbiddenError(
          `Permission refusée. Permission requise: ${permission}`
        );
      }

      next();

    } catch (error) {
      next(error);
    }
  };
};

/**
 * Middleware pour vérifier plusieurs permissions (OR logic)
 * 
 * @param {...string} permissions - Permissions (au moins une requise)
 * @returns {Function} Express middleware
 * 
 * @example
 * router.get('/data', checkAnyPermission('data:read', 'admin:read'), handler);
 */
const checkAnyPermission = (...permissions) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentification requise');
      }

      const userPermissions = ROLE_PERMISSIONS[req.user.role] || [];

      // Au moins une permission doit être présente
      const hasAnyPermission = userPermissions.includes('*') ||
                              permissions.some(p => userPermissions.includes(p));

      if (!hasAnyPermission) {
        throw new ForbiddenError(
          `Permission refusée. Au moins une permission requise: ${permissions.join(', ')}`
        );
      }

      next();

    } catch (error) {
      next(error);
    }
  };
};

/**
 * Middleware pour vérifier propriété de la ressource
 * 
 * Permet à un utilisateur d'accéder uniquement à ses propres ressources
 * sauf s'il est admin
 * 
 * @param {string} resourceUserIdField - Champ contenant l'ID propriétaire
 * @returns {Function} Express middleware
 * 
 * @example
 * router.get('/audits/:id', checkOwnership('executed_by'), handler);
 */
const checkOwnership = (resourceUserIdField = 'user_id') => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentification requise');
      }

      // Admin et Super Admin peuvent tout voir
      if (['ADMIN', 'SUPER_ADMIN'].includes(req.user.role)) {
        return next();
      }

      // Vérifier ownership
      const resourceUserId = req.resource?.[resourceUserIdField];

      if (resourceUserId && resourceUserId !== req.user.id) {
        logger.warn('Accès refusé (pas propriétaire):', {
          userId: req.user.id,
          resourceUserId,
          path: req.path
        });

        throw new ForbiddenError('Vous ne pouvez accéder qu\'à vos propres ressources');
      }

      next();

    } catch (error) {
      next(error);
    }
  };
};

/**
 * Helper pour obtenir permissions d'un rôle
 * 
 * @param {string} role - Rôle
 * @returns {Array<string>} Liste permissions
 */
const getRolePermissions = (role) => {
  return ROLE_PERMISSIONS[role] || [];
};

/**
 * Helper pour vérifier si un rôle a une permission
 * 
 * @param {string} role - Rôle
 * @param {string} permission - Permission
 * @returns {boolean}
 */
const roleHasPermission = (role, permission) => {
  const permissions = getRolePermissions(role);
  return permissions.includes('*') || permissions.includes(permission);
};

module.exports = {
  checkRole,
  checkPermission,
  checkAnyPermission,
  checkOwnership,
  getRolePermissions,
  roleHasPermission,
  ROLE_PERMISSIONS
};