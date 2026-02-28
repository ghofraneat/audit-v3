// src/validators/auth.validator.js

const Joi = require('joi');

/**
 * Validators pour routes d'authentification
 * 
 * Utilise Joi pour validation stricte des inputs
 */

// Regex pour validation mot de passe fort
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]/;

/**
 * Schema validation login
 */
const loginSchema = Joi.object({
  email: Joi.string()
    .email()
    .required()
    .messages({
      'string.email': 'Email invalide',
      'any.required': 'Email requis'
    }),
  
  password: Joi.string()
    .required()
    .messages({
      'any.required': 'Mot de passe requis'
    })
});

/**
 * Schema validation inscription
 */
const registerSchema = Joi.object({
  name: Joi.string()
    .min(2)
    .max(100)
    .required()
    .messages({
      'string.min': 'Le nom doit contenir au moins 2 caractères',
      'string.max': 'Le nom ne peut dépasser 100 caractères',
      'any.required': 'Nom requis'
    }),
  
  email: Joi.string()
    .email()
    .required()
    .messages({
      'string.email': 'Email invalide',
      'any.required': 'Email requis'
    }),
  
  password: Joi.string()
    .min(8)
    .pattern(PASSWORD_REGEX)
    .required()
    .messages({
      'string.min': 'Le mot de passe doit contenir au moins 8 caractères',
      'string.pattern.base': 'Le mot de passe doit contenir: 1 majuscule, 1 minuscule, 1 chiffre, 1 caractère spécial (@$!%*?&#)',
      'any.required': 'Mot de passe requis'
    }),
  
  role: Joi.string()
    .valid('TECHNICIAN', 'CLIENT')
    .default('TECHNICIAN')
    .messages({
      'any.only': 'Rôle invalide. Valeurs autorisées: TECHNICIAN, CLIENT'
    })
});

/**
 * Schema validation changement mot de passe
 */
const changePasswordSchema = Joi.object({
  currentPassword: Joi.string()
    .required()
    .messages({
      'any.required': 'Mot de passe actuel requis'
    }),
  
  newPassword: Joi.string()
    .min(8)
    .pattern(PASSWORD_REGEX)
    .required()
    .invalid(Joi.ref('currentPassword'))
    .messages({
      'string.min': 'Le nouveau mot de passe doit contenir au moins 8 caractères',
      'string.pattern.base': 'Le mot de passe doit contenir: 1 majuscule, 1 minuscule, 1 chiffre, 1 caractère spécial',
      'any.required': 'Nouveau mot de passe requis',
      'any.invalid': 'Le nouveau mot de passe doit être différent de l\'ancien'
    })
});

/**
 * Schema validation forgot password
 */
const forgotPasswordSchema = Joi.object({
  email: Joi.string()
    .email()
    .required()
    .messages({
      'string.email': 'Email invalide',
      'any.required': 'Email requis'
    })
});

/**
 * Schema validation reset password
 */
const resetPasswordSchema = Joi.object({
  token: Joi.string()
    .required()
    .messages({
      'any.required': 'Token requis'
    }),
  
  newPassword: Joi.string()
    .min(8)
    .pattern(PASSWORD_REGEX)
    .required()
    .messages({
      'string.min': 'Le mot de passe doit contenir au moins 8 caractères',
      'string.pattern.base': 'Le mot de passe doit contenir: 1 majuscule, 1 minuscule, 1 chiffre, 1 caractère spécial',
      'any.required': 'Nouveau mot de passe requis'
    })
});

/**
 * Schema validation code 2FA
 */
const twoFactorCodeSchema = Joi.object({
  totpCode: Joi.string()
    .length(6)
    .pattern(/^\d{6}$/)
    .required()
    .messages({
      'string.length': 'Le code doit contenir 6 chiffres',
      'string.pattern.base': 'Le code doit être composé uniquement de chiffres',
      'any.required': 'Code 2FA requis'
    }),
  
  userId: Joi.number()
    .integer()
    .positive()
    .when('$isLogin', {
      is: true,
      then: Joi.required()
    })
    .messages({
      'number.base': 'ID utilisateur invalide',
      'any.required': 'ID utilisateur requis'
    })
});

/**
 * Middleware factory pour validation
 * 
 * @param {Joi.Schema} schema - Schema Joi
 * @param {string} property - Propriété à valider (body, query, params)
 * @returns {Function} Express middleware
 */
const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false, // Retourner toutes les erreurs
      stripUnknown: true // Supprimer champs non définis
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      return res.status(400).json({
        success: false,
        message: 'Erreurs de validation',
        errors
      });
    }

    // Remplacer par valeur validée (avec defaults appliqués)
    req[property] = value;
    next();
  };
};

// Export middlewares prêts à l'emploi
module.exports = {
  validateLogin: validate(loginSchema),
  validateRegister: validate(registerSchema),
  validateChangePassword: validate(changePasswordSchema),
  validateForgotPassword: validate(forgotPasswordSchema),
  validateResetPassword: validate(resetPasswordSchema),
  validate2FACode: validate(twoFactorCodeSchema),
  
  // Export schemas pour réutilisation
  schemas: {
    loginSchema,
    registerSchema,
    changePasswordSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    twoFactorCodeSchema
  }
};