//  authController.js  —  Backend Express + Sequelize
// ============================================================

const bcrypt    = require('bcryptjs');
const jwt       = require('jsonwebtoken');
const crypto    = require('crypto');
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

// ─────────────────────────────────────────
//  Config JWT
// ─────────────────────────────────────────
const JWT_SECRET         = process.env.JWT_SECRET     || 'change_me_in_production';
const JWT_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRATION || process.env.JWT_EXPIRES_IN || '7d';
const REFRESH_EXPIRES_MS = 7 * 24 * 60 * 60 * 1000; // 7 jours

const signAccessToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

const refreshExpiresAt = () => new Date(Date.now() + REFRESH_EXPIRES_MS);

// ─────────────────────────────────────────
//  POST /api/auth/login
// ─────────────────────────────────────────
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password)
      return res.status(400).json({ message: 'Email et mot de passe requis.' });

    // Sequelize raw query avec named replacements (:param)
    const [user] = await sequelize.query(
      `SELECT id, name, email, password_hash, role, is_active, must_change_password
       FROM users
       WHERE email = :email
       LIMIT 1`,
      { replacements: { email: email.toLowerCase().trim() }, type: QueryTypes.SELECT }
    );

    if (!user || !(await bcrypt.compare(password, user.password_hash)))
      return res.status(401).json({ message: 'Email ou mot de passe incorrect.' });

    if (!user.is_active)
      return res.status(403).json({ message: 'Compte désactivé. Contactez un administrateur.' });

    const accessToken  = signAccessToken(user);
    const refreshToken = crypto.randomBytes(64).toString('hex');

    await sequelize.query(
      `INSERT INTO refresh_tokens (user_id, token, expires_at, created_at)
       VALUES (:userId, :token, :expiresAt, NOW())`,
      {
        replacements: { userId: user.id, token: refreshToken, expiresAt: refreshExpiresAt() },
        type: QueryTypes.INSERT,
      }
    );

    return res.status(200).json({
      accessToken,
      refreshToken,
      user: {
        id:                   user.id,
        name:                 user.name,
        email:                user.email,
        role:                 user.role,
        is_active:            user.is_active,
        must_change_password: user.must_change_password,
      },
    });
  } catch (err) {
    console.error('[authController] login error:', err);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};

// ─────────────────────────────────────────
//  POST /api/auth/logout
// ─────────────────────────────────────────
const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      await sequelize.query(
        `UPDATE refresh_tokens SET revoked = true WHERE token = :token`,
        { replacements: { token: refreshToken }, type: QueryTypes.UPDATE }
      );
    }

    return res.status(200).json({ message: 'Déconnecté avec succès.' });
  } catch (err) {
    console.error('[authController] logout error:', err);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};

// ─────────────────────────────────────────
//  POST /api/auth/refresh  (rotation token)
// ─────────────────────────────────────────
const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken)
      return res.status(400).json({ message: 'Refresh token requis.' });

    const [row] = await sequelize.query(
      `SELECT rt.id, rt.user_id,
              u.id   AS uid,
              u.name, u.email, u.role, u.is_active
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
       WHERE rt.token    = :token
         AND rt.revoked  = false
         AND rt.expires_at > NOW()
       LIMIT 1`,
      { replacements: { token: refreshToken }, type: QueryTypes.SELECT }
    );

    if (!row)
      return res.status(401).json({ message: 'Refresh token invalide ou expiré.' });

    if (!row.is_active)
      return res.status(403).json({ message: 'Compte désactivé.' });

    // Rotation — révoquer l'ancien token
    await sequelize.query(
      `UPDATE refresh_tokens SET revoked = true WHERE id = :id`,
      { replacements: { id: row.id }, type: QueryTypes.UPDATE }
    );

    // Insérer le nouveau refresh token
    const newRefreshToken = crypto.randomBytes(64).toString('hex');
    await sequelize.query(
      `INSERT INTO refresh_tokens (user_id, token, expires_at, created_at)
       VALUES (:userId, :token, :expiresAt, NOW())`,
      {
        replacements: { userId: row.user_id, token: newRefreshToken, expiresAt: refreshExpiresAt() },
        type: QueryTypes.INSERT,
      }
    );

    const accessToken = signAccessToken({ id: row.uid, email: row.email, role: row.role });

    return res.status(200).json({ accessToken, refreshToken: newRefreshToken });
  } catch (err) {
    console.error('[authController] refresh error:', err);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};

// ─────────────────────────────────────────
//  GET /api/auth/me  (protégé)
// ─────────────────────────────────────────
const me = async (req, res) => {
  try {
    const [user] = await sequelize.query(
      `SELECT id, name, email, role, is_active, must_change_password, created_at
       FROM users WHERE id = :id LIMIT 1`,
      { replacements: { id: req.user.id }, type: QueryTypes.SELECT }
    );

    if (!user)
      return res.status(404).json({ message: 'Utilisateur introuvable.' });

    return res.status(200).json(user);
  } catch (err) {
    console.error('[authController] me error:', err);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};

// ─────────────────────────────────────────
//  POST /api/auth/change-password  (protégé)
// ─────────────────────────────────────────
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword)
      return res.status(400).json({ message: 'Les deux mots de passe sont requis.' });

    if (newPassword.length < 8)
      return res.status(400).json({ message: 'Minimum 8 caractères.' });

    const [user] = await sequelize.query(
      `SELECT password_hash FROM users WHERE id = :id LIMIT 1`,
      { replacements: { id: req.user.id }, type: QueryTypes.SELECT }
    );

    if (!user || !(await bcrypt.compare(currentPassword, user.password_hash)))
      return res.status(401).json({ message: 'Mot de passe actuel incorrect.' });

    const newHash = await bcrypt.hash(newPassword, 12);

    await sequelize.query(
      `UPDATE users SET password_hash = :hash, must_change_password = false WHERE id = :id`,
      { replacements: { hash: newHash, id: req.user.id }, type: QueryTypes.UPDATE }
    );

    // Révoquer tous les refresh tokens (sécurité)
    await sequelize.query(
      `UPDATE refresh_tokens SET revoked = true WHERE user_id = :userId`,
      { replacements: { userId: req.user.id }, type: QueryTypes.UPDATE }
    );

    return res.status(200).json({ message: 'Mot de passe mis à jour avec succès.' });
  } catch (err) {
    console.error('[authController] changePassword error:', err);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};

module.exports = { login, logout, refresh, me, changePassword };
