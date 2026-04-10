// src/validators/user.validator.js

const Joi = require('joi');

/**
 * Validators pour routes utilisateurs
 */

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]/;

/**
 * Schema validation création utilisateur (par admin)
 */
const createUserSchema = Joi.object({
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
      'string.pattern.base': 'Le mot de passe doit contenir: 1 majuscule, 1 minuscule, 1 chiffre, 1 caractère spécial',
      'any.required': 'Mot de passe requis'
    }),
  
  role: Joi.string()
    .valid('SUPER_ADMIN', 'ADMIN', 'TECHNICIAN', 'CLIENT')
    .required()
    .messages({
      'any.only': 'Rôle invalide',
      'any.required': 'Rôle requis'
    })
});

/**
 * Schema validation modification utilisateur
 */
const updateUserSchema = Joi.object({
  name: Joi.string()
    .min(2)
    .max(100)
    .messages({
      'string.min': 'Le nom doit contenir au moins 2 caractères',
      'string.max': 'Le nom ne peut dépasser 100 caractères'
    }),
  
  email: Joi.string()
    .email()
    .messages({
      'string.email': 'Email invalide'
    }),
  
  role: Joi.string()
    .valid('SUPER_ADMIN', 'ADMIN', 'TECHNICIAN', 'CLIENT')
    .messages({
      'any.only': 'Rôle invalide'
    }),
  
  is_active: Joi.boolean()
}).min(1); // Au moins un champ doit être présent

/**
 * Schema validation ID utilisateur (params)
 */
const userIdSchema = Joi.object({
  id: Joi.number()
    .integer()
    .positive()
    .required()
    .messages({
      'number.base': 'ID utilisateur invalide',
      'number.integer': 'ID utilisateur doit être un entier',
      'number.positive': 'ID utilisateur doit être positif',
      'any.required': 'ID utilisateur requis'
    })
});

/**
 * Schema validation query parameters liste utilisateurs
 */
const getUsersQuerySchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1)
    .messages({
      'number.min': 'Le numéro de page doit être >= 1'
    }),
  
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20)
    .messages({
      'number.min': 'La limite doit être >= 1',
      'number.max': 'La limite ne peut dépasser 100'
    }),
  
  role: Joi.string()
    .valid('SUPER_ADMIN', 'ADMIN', 'TECHNICIAN', 'CLIENT')
    .messages({
      'any.only': 'Rôle de filtre invalide'
    }),
  
  isActive: Joi.boolean(),
  
  search: Joi.string()
    .max(100)
    .messages({
      'string.max': 'La recherche ne peut dépasser 100 caractères'
    })
});

/**
 * Middleware factory pour validation
 */
const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true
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

    req[property] = value;
    next();
  };
};

module.exports = {
  validateCreateUser: validate(createUserSchema),
  validateUpdateUser: validate(updateUserSchema),
  validateUserId: validate(userIdSchema, 'params'),
  validateGetUsersQuery: validate(getUsersQuerySchema, 'query'),
  
  schemas: {
    createUserSchema,
    updateUserSchema,
    userIdSchema,
    getUsersQuerySchema
  }
};