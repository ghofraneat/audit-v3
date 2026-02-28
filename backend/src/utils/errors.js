// src/utils/errors.js
class ApiError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends ApiError {
  constructor(errors) {
    super(400, 'Erreur de validation', errors);
  }
}

class UnauthorizedError extends ApiError {
  constructor(message = 'Non autorisé') {
    super(401, message);
  }
}

class ForbiddenError extends ApiError {
  constructor(message = 'Accès interdit') {
    super(403, message);
  }
}

class NotFoundError extends ApiError {
  constructor(resource = 'Ressource') {
    super(404, `${resource} non trouvé(e)`);
  }
}

module.exports = {
  ApiError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError
};