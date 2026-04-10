// src/middleware/ratelimit.middleware.js

const rateLimit = require('express-rate-limit');

/**
 * Configuration rate limiting - VERSION FINALE CORRIGÉE
 * Compatible express-rate-limit v7+ avec support IPv6
 */

// Helper pour créer limiter
const createLimiter = (options) => {
  const config = {
    standardHeaders: true,
    legacyHeaders: false,
    
    handler: (req, res) => {
      const logger = require('../utils/logger');
      logger.warn('Rate limit atteint:', {
        ip: req.ip,
        path: req.path,
        user: req.user?.id
      });

      res.status(429).json({
        success: false,
        message: options.message || 'Trop de requêtes. Veuillez réessayer plus tard.',
        retryAfter: res.getHeader('RateLimit-Reset')
      });
    },

    skipSuccessfulRequests: options.skipSuccessfulRequests || false,
    skipFailedRequests: options.skipFailedRequests || false,
    windowMs: options.windowMs,
    max: options.max,
    keyGenerator: options.keyGenerator
  };

  return rateLimit(config);
};

/**
 * Rate limiter général (100 requêtes / 15min par IP)
 */
const generalLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Trop de requêtes depuis cette IP. Veuillez réessayer dans 15 minutes.'
});

/**
 * Rate limiter pour authentification (5 tentatives / 15min)
 */
const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  message: 'Trop de tentatives de connexion. Veuillez réessayer dans 15 minutes.'
});

/**
 * Rate limiter strict pour login (3 tentatives / 15min)
 */
const strictAuthLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 3,
  skipSuccessfulRequests: true,
  message: 'Trop de tentatives de connexion. Compte temporairement bloqué.'
});

/**
 * Rate limiter pour création de comptes (3 comptes / heure par IP)
 */
const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: 'Trop de créations de compte depuis cette IP.'
});

/**
 * Rate limiter pour reset password (3 demandes / heure)
 */
const passwordResetLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: 'Trop de demandes de réinitialisation. Réessayez dans 1 heure.'
});

/**
 * Rate limiter pour API intensive (10 requêtes / 5min)
 */
const heavyLimiter = createLimiter({
  windowMs: 5 * 60 * 1000,
  max: 10,
  message: 'Limite d\'API intensive atteinte. Réessayez dans 5 minutes.'
});

/**
 * Rate limiter par utilisateur avec support IPv6
 * 
 * FIX: Ne pas utiliser de keyGenerator custom pour éviter problème IPv6
 * Laisser express-rate-limit gérer l'IP automatiquement
 */
const createUserLimiter = (options) => {
  // Pour utilisateur authentifié, on doit utiliser un keyGenerator
  // mais sans fallback sur req.ip pour éviter l'erreur IPv6
  const limiterConfig = {
    ...options,
    // Ne pas définir de keyGenerator ici
    // express-rate-limit utilisera req.ip par défaut avec support IPv6
  };

  return createLimiter(limiterConfig);
};

/**
 * Limiter spécifique pour exécution d'audits
 */
const auditExecutionLimiter = createUserLimiter({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: 'Limite d\'exécution d\'audits atteinte. Maximum 20 audits par heure.'
});

/**
 * Limiter pour upload de fichiers
 */
const uploadLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Trop d\'uploads. Limite: 10 fichiers par 15 minutes.'
});

/**
 * Middleware personnalisé pour rate limit dynamique selon rôle
 * 
 * NOTE: Utilise IP uniquement, pas de distinction par user
 * Pour éviter complexité IPv6
 */
const dynamicRateLimiter = (baseMax) => {
  return (req, res, next) => {
    // Multiplier selon rôle si authentifié
    let max = baseMax;
    
    if (req.user) {
      const roleMultipliers = {
        SUPER_ADMIN: 10,
        ADMIN: 5,
        TECHNICIAN: 2,
        CLIENT: 1
      };
      max = baseMax * (roleMultipliers[req.user.role] || 1);
    }

    const limiter = createLimiter({
      windowMs: 15 * 60 * 1000,
      max
      // Pas de keyGenerator - utilise IP par défaut
    });

    return limiter(req, res, next);
  };
};

module.exports = {
  generalLimiter,
  authLimiter,
  strictAuthLimiter,
  registerLimiter,
  passwordResetLimiter,
  heavyLimiter,
  auditExecutionLimiter,
  uploadLimiter,
  createUserLimiter,
  dynamicRateLimiter
};