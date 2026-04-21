// src/controllers/users.controller.js
const sequelize      = require('../config/database');
const { QueryTypes } = require('sequelize');
const bcrypt         = require('bcryptjs');
const crypto         = require('crypto');
const path           = require('path');
const fs             = require('fs');
const { sendWelcomeEmail } = require('../services/email.service');

// ══════════════════════════════════════════════════════════════
//  GET /api/users/me
// ══════════════════════════════════════════════════════════════
const getMe = async (req, res) => {
  try {
    const [user] = await sequelize.query(
      `SELECT id, name, email, role, is_active, photo_url,
              created_at, last_login, must_change_password,
              xp, level, streak, badges,
              COALESCE(notif_audits,   true)            AS notif_audits,
              COALESCE(notif_actions,  true)            AS notif_actions,
              COALESCE(notif_alertes,  true)            AS notif_alertes,
              COALESCE(langue,   'fr')                  AS langue,
              COALESCE(timezone, 'Africa/Tunis')        AS timezone
       FROM users WHERE id = :id`,
      { replacements: { id: req.user.id }, type: QueryTypes.SELECT }
    );
    if (!user) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    return res.status(200).json(user);
  } catch (err) {
    console.error('[users] getMe:', err.message);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
//  PUT /api/users/me
// ══════════════════════════════════════════════════════════════
const updateMe = async (req, res) => {
  try {
    const { name, notif_audits, notif_actions, notif_alertes, langue, timezone } = req.body;

    await sequelize.query(
      `UPDATE users SET
         name           = COALESCE(:name,           name),
         notif_audits   = COALESCE(:notif_audits,   notif_audits),
         notif_actions  = COALESCE(:notif_actions,  notif_actions),
         notif_alertes  = COALESCE(:notif_alertes,  notif_alertes),
         langue         = COALESCE(:langue,          langue),
         timezone       = COALESCE(:timezone,        timezone)
       WHERE id = :id`,
      {
        replacements: {
          id:            req.user.id,
          name:          name           ?? null,
          notif_audits:  notif_audits   ?? null,
          notif_actions: notif_actions  ?? null,
          notif_alertes: notif_alertes  ?? null,
          langue:        langue         ?? null,
          timezone:      timezone       ?? null,
        },
        type: QueryTypes.UPDATE,
      }
    );

    const [updated] = await sequelize.query(
      `SELECT id, name, email, role, is_active, photo_url, created_at, last_login,
              xp, level, streak, badges,
              notif_audits, notif_actions, notif_alertes, langue, timezone
       FROM users WHERE id = :id`,
      { replacements: { id: req.user.id }, type: QueryTypes.SELECT }
    );
    return res.status(200).json(updated);
  } catch (err) {
    console.error('[users] updateMe:', err.message);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
//  POST /api/users/me/photo
// ══════════════════════════════════════════════════════════════
const uploadPhoto = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Aucun fichier reçu.' });

    const [current] = await sequelize.query(
      `SELECT photo_url FROM users WHERE id = :id`,
      { replacements: { id: req.user.id }, type: QueryTypes.SELECT }
    );
    if (current?.photo_url && current.photo_url.startsWith('/uploads/photos/')) {
      const oldPath = path.join(__dirname, '../../public', current.photo_url);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    const photoUrl = `/uploads/photos/${req.file.filename}`;
    await sequelize.query(
      `UPDATE users SET photo_url = :url WHERE id = :id`,
      { replacements: { url: photoUrl, id: req.user.id }, type: QueryTypes.UPDATE }
    );

    return res.status(200).json({ photoUrl, message: 'Photo mise à jour.' });
  } catch (err) {
    console.error('[users] uploadPhoto:', err.message);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// ══════════════════════════════════════════════════════════════
//  GET /api/users  — ADMIN
// ══════════════════════════════════════════════════════════════
const getAll = async (req, res) => {
  try {
    const users = await sequelize.query(
      `SELECT id, name, email, role, is_active, must_change_password, created_at, last_login
       FROM users ORDER BY created_at DESC`,
      { type: QueryTypes.SELECT }
    );
    return res.status(200).json(users);
  } catch (err) {
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// ══════════════════════════════════════════════════════════════
//  PUT /api/users/:id  — ADMIN
// ══════════════════════════════════════════════════════════════
const update = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, is_active } = req.body;
    await sequelize.query(
      `UPDATE users SET role = COALESCE(:role, role), is_active = COALESCE(:is_active, is_active) WHERE id = :id`,
      { replacements: { id, role: role ?? null, is_active: is_active ?? null }, type: QueryTypes.UPDATE }
    );
    const [user] = await sequelize.query(
      `SELECT id, name, email, role, is_active, created_at FROM users WHERE id = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    return res.status(200).json(user);
  } catch (err) {
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// ══════════════════════════════════════════════════════════════
//  POST /api/users/:id/reset-password  — ADMIN
// ══════════════════════════════════════════════════════════════
const resetPassword = async (req, res) => {
  try {
    const { id } = req.params;

    // Récupère les infos de l'utilisateur
    const [user] = await sequelize.query(
      `SELECT name, email, role FROM users WHERE id = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    if (!user) return res.status(404).json({ message: 'Utilisateur introuvable.' });

    const temporaryPassword = crypto.randomBytes(5).toString('hex') + 'A1!';
    const hash = await bcrypt.hash(temporaryPassword, 12);

    await sequelize.query(
      `UPDATE users SET password_hash = :hash, must_change_password = true WHERE id = :id`,
      { replacements: { hash, id }, type: QueryTypes.UPDATE }
    );

    await sequelize.query(
      `UPDATE refresh_tokens SET revoked = true WHERE user_id = :id`,
      { replacements: { id }, type: QueryTypes.UPDATE }
    );

    // Envoi de l'email avec le mot de passe temporaire
    try {
      const nameParts = user.name.trim().split(' ');
      await sendWelcomeEmail({
        to:                user.email,
        firstName:         nameParts[0],
        lastName:          nameParts.slice(1).join(' ') || '',
        role:              user.role,
        temporaryPassword,
      });
      console.log(`✅ Email reset envoyé à ${user.email}`);
    } catch (emailErr) {
      console.error('⚠️ Email non envoyé :', emailErr.message);
    }

    return res.status(200).json({ temporaryPassword });
  } catch (err) {
    console.error('[resetPassword]:', err.message);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// ══════════════════════════════════════════════════════════════
//  DELETE /api/users/:id  — ADMIN
// ══════════════════════════════════════════════════════════════
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (parseInt(id) === req.user.id)
      return res.status(400).json({ message: 'Vous ne pouvez pas supprimer votre propre compte.' });
    await sequelize.query(`DELETE FROM refresh_tokens WHERE user_id = :id`, { replacements: { id }, type: QueryTypes.DELETE });
    await sequelize.query(`DELETE FROM users WHERE id = :id`, { replacements: { id }, type: QueryTypes.DELETE });
    return res.status(200).json({ message: 'Utilisateur supprimé.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// ══════════════════════════════════════════════════════════════
//  POST /api/users/add  — ADMIN
// ══════════════════════════════════════════════════════════════
const addUser = async (req, res) => {
  try {
    const { name, email, role } = req.body;
    if (!name || !email || !role)
      return res.status(400).json({ message: 'Nom, email et rôle sont obligatoires.' });

    const [existing] = await sequelize.query(
      `SELECT id FROM users WHERE email = :email LIMIT 1`,
      { replacements: { email: email.toLowerCase().trim() }, type: QueryTypes.SELECT }
    );
    if (existing) return res.status(409).json({ message: 'Cet email est déjà utilisé.' });

    const temporaryPassword = crypto.randomBytes(5).toString('hex') + 'A1!';
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    await sequelize.query(
      `INSERT INTO users (name, email, role, password_hash, is_active, must_change_password, created_at)
       VALUES (:name, :email, :role, :passwordHash, true, true, NOW())`,
      { replacements: { name: name.trim(), email: email.toLowerCase().trim(), role, passwordHash }, type: QueryTypes.INSERT }
    );

    try {
      const nameParts = name.trim().split(' ');
      await sendWelcomeEmail({
        to:                email.toLowerCase().trim(),
        firstName:         nameParts[0],
        lastName:          nameParts.slice(1).join(' ') || '',
        role,
        temporaryPassword,
      });
    } catch (emailErr) {
      console.error('⚠️ Email non envoyé :', emailErr.message);
    }

    return res.status(201).json({ message: `Utilisateur ${name} créé.`, temporaryPassword });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur lors de la création.' });
  }
};

module.exports = { getMe, updateMe, uploadPhoto, getAll, update, resetPassword, deleteUser, addUser };