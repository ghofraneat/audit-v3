// src/middleware/error.middleware.js

const logger = require('../utils/logger');

/**
 * Middleware global de gestion d'erreurs
 * 
 * Doit être le DERNIER middleware dans app.js
 * Attrape toutes les erreurs et renvoie une réponse standardisée
 */
const errorMiddleware = (err, req, res, next) => {
  // Par défaut: 500 Internal Server Error
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Erreur serveur interne';
  let errors = err.errors || null;

  // Log erreur (avec stack trace pour erreurs 500)
  if (statusCode >= 500) {
    logger.error('Erreur serveur:', {
      error: err.message,
      stack: err.stack,
      url: req.originalUrl,
      method: req.method,
      ip: req.ip,
      user: req.user?.id
    });
  } else {
    logger.warn(`Erreur ${statusCode}:`, {
      error: err.message,
      url: req.originalUrl,
      method: req.method,
      user: req.user?.id
    });
  }

  // Erreurs Sequelize
  if (err.name === 'SequelizeValidationError') {
    statusCode = 400;
    message = 'Erreur de validation';
    errors = err.errors.map(e => ({
      field: e.path,
      message: e.message,
      type: e.type
    }));
  }

  if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 409;
    message = 'Cette ressource existe déjà';
    errors = err.errors.map(e => ({
      field: e.path,
      message: e.message
    }));
  }

  if (err.name === 'SequelizeForeignKeyConstraintError') {
    statusCode = 400;
    message = 'Référence invalide (clé étrangère)';
  }

  if (err.name === 'SequelizeDatabaseError') {
    statusCode = 500;
    message = 'Erreur de base de données';
    // Ne pas exposer détails BD en production
    if (process.env.NODE_ENV === 'production') {
      message = 'Erreur serveur';
    }
  }

  // Erreurs JWT
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Token d\'authentification invalide';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expiré';
  }

  // Erreurs Joi (validation)
  if (err.isJoi) {
    statusCode = 400;
    message = 'Erreur de validation';
    errors = err.details.map(detail => ({
      field: detail.path.join('.'),
      message: detail.message,
      type: detail.type
    }));
  }

  // Erreurs Multer (upload)
  if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Fichier trop volumineux';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Trop de fichiers';
    } else {
      message = 'Erreur lors de l\'upload du fichier';
    }
  }

  // Construire réponse
  const response = {
    success: false,
    message,
    code: err.code || undefined
  };

  // Ajouter errors si présents
  if (errors) {
    response.errors = errors;
  }

  // Ajouter stack trace en développement
  if (process.env.NODE_ENV === 'development' && err.stack) {
    response.stack = err.stack;
  }

  // Envoyer réponse
  res.status(statusCode).json(response);
};

/**
 * Middleware pour gérer les 404 (Route non trouvée)
 * 
 * À placer après toutes les routes mais avant errorMiddleware
 */
const notFoundMiddleware = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: 'Route non trouvée',
    path: req.originalUrl,
    method: req.method
  });
};

/**
 * Middleware async wrapper
 * 
 * Permet d'éviter try/catch dans chaque route async
 * 
 * @example
 * router.get('/users', asyncHandler(async (req, res) => {
 *   const users = await User.findAll();
 *   res.json(users);
 * }));
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

module.exports = {
  errorMiddleware,
  notFoundMiddleware,
  asyncHandler
};