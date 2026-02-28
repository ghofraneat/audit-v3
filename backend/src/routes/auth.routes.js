const express                                        = require('express');
const { body, validationResult }                     = require('express-validator');
const rateLimit                                      = require('express-rate-limit');
const jwt                                            = require('jsonwebtoken');
const { login, logout, refresh, me, changePassword } = require('../controllers/AuthController');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
};

const authenticateToken = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Token manquant.' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'change_me_in_production');
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError')
      return res.status(401).json({ message: 'Token expiré.', code: 'TOKEN_EXPIRED' });
    return res.status(403).json({ message: 'Token invalide.' });
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: 'Non authentifié.' });
  if (!roles.includes(req.user.role))
    return res.status(403).json({ message: `Accès refusé. Rôle requis : ${roles.join(' ou ')}.` });
  next();
};

// ✅ 100 tentatives en dev, 10 en production
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 10 : 100,
  message: { message: 'Trop de tentatives. Réessayez dans 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const loginRules = [
  body('email').isEmail().withMessage('Email invalide.').normalizeEmail(),
  body('password').notEmpty().withMessage('Mot de passe requis.'),
];

const changePasswordRules = [
  body('currentPassword').notEmpty().withMessage('Mot de passe actuel requis.'),
  body('newPassword')
    .isLength({ min: 8 }).withMessage('Minimum 8 caractères.')
    .matches(/[A-Z]/).withMessage('Au moins une majuscule.')
    .matches(/[0-9]/).withMessage('Au moins un chiffre.'),
];

router.post('/login',           loginLimiter, loginRules, validate, login);
router.post('/logout',          logout);
router.post('/refresh',         refresh);
router.get ('/me',              authenticateToken, me);
router.post('/change-password', authenticateToken, changePasswordRules, validate, changePassword);

module.exports = router;
module.exports.authenticateToken = authenticateToken;
module.exports.requireRole       = requireRole;