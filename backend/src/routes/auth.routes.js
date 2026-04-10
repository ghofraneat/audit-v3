// src/routes/auth.routes.js
const express                                        = require('express');
const { body, validationResult }                     = require('express-validator');
const rateLimit                                      = require('express-rate-limit');
const jwt                                            = require('jsonwebtoken');
const crypto                                         = require('crypto');
const bcrypt                                         = require('bcryptjs');
const sequelize                                      = require('../config/database');
const { QueryTypes }                                 = require('sequelize');
const { sendResetEmail }                             = require('../config/mailer');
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

// ── Routes existantes ────────────────────────────────────────
router.post('/login',           loginLimiter, loginRules, validate, login);
router.post('/logout',          logout);
router.post('/refresh',         refresh);
router.get ('/me',              authenticateToken, me);
router.post('/change-password', authenticateToken, changePasswordRules, validate, changePassword);

// ── POST /api/auth/forgot-password ──────────────────────────
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email requis.' });

    const [user] = await sequelize.query(
      `SELECT id, name, email FROM users WHERE email = :email AND is_active = true`,
      { replacements: { email: email.toLowerCase().trim() }, type: QueryTypes.SELECT }
    );

    if (!user) {
      console.log(`[forgot-password] Email inconnu: ${email}`);
      return res.status(200).json({ message: 'Si cet email existe, un lien a été envoyé.' });
    }

    const resetToken   = crypto.randomBytes(32).toString('hex');
    const resetExpires = new Date(Date.now() + 3600 * 1000);

    await sequelize.query(
      `UPDATE users SET reset_token = :token, reset_expires = :expires WHERE id = :id`,
      { replacements: { token: resetToken, expires: resetExpires, id: user.id }, type: QueryTypes.UPDATE }
    );

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetUrl    = `${frontendUrl}/auth/reset-password?token=${resetToken}&email=${encodeURIComponent(user.email)}`;

    await sendResetEmail(user.email, user.name, resetUrl);
    console.log(`✅ Email reset envoyé à ${user.email}`);

    return res.status(200).json({ message: 'Si cet email existe, un lien a été envoyé.' });
  } catch (err) {
    console.error('[forgot-password]:', err);
    return res.status(500).json({ message: 'Erreur lors de l\'envoi de l\'email.' });
  }
});

// ── POST /api/auth/reset-password ───────────────────────────
router.post('/reset-password', async (req, res) => {
  try {
    const { email, token, newPassword } = req.body;
    if (!email || !token || !newPassword)
      return res.status(400).json({ message: 'Paramètres manquants.' });

    if (newPassword.length < 6)
      return res.status(400).json({ message: 'Minimum 6 caractères.' });

    const [user] = await sequelize.query(
      `SELECT id FROM users
       WHERE email = :email
         AND reset_token = :token
         AND reset_expires > NOW()`,
      { replacements: { email: email.toLowerCase().trim(), token }, type: QueryTypes.SELECT }
    );

    if (!user) return res.status(400).json({ message: 'Lien invalide ou expiré.' });

    const hashed = await bcrypt.hash(newPassword, 10);
    await sequelize.query(
      `UPDATE users SET password_hash = :pwd, reset_token = NULL, reset_expires = NULL,
       must_change_password = false WHERE id = :id`,  // ✅ virgule ajoutée
      { replacements: { pwd: hashed, id: user.id }, type: QueryTypes.UPDATE }
    );

    return res.status(200).json({ message: 'Mot de passe réinitialisé avec succès.' });
  } catch (err) {
    console.error('[reset-password]:', err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
});

module.exports = router;
module.exports.authenticateToken = authenticateToken;
module.exports.requireRole       = requireRole;