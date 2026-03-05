// src/controllers/users.controller.js
const sequelize     = require('../config/database');
const { QueryTypes } = require('sequelize');
const bcrypt        = require('bcryptjs');
const crypto        = require('crypto');
const { sendWelcomeEmail } = require('../services/email.service');

// GET /api/users
const getAll = async (req, res) => {
  try {
    const users = await sequelize.query(
      `SELECT id, name, email, role, is_active, must_change_password, created_at, last_login
       FROM users ORDER BY created_at DESC`,
      { type: QueryTypes.SELECT }
    );
    return res.status(200).json(users);
  } catch (err) {
    console.error('[usersController] getAll error:', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// PUT /api/users/:id
const update = async (req, res) => {
  try {
    const { id }              = req.params;
    const { role, is_active } = req.body;

    await sequelize.query(
      `UPDATE users SET 
        role      = COALESCE(:role,      role),
        is_active = COALESCE(:is_active, is_active)
       WHERE id = :id`,
      { replacements: { id, role: role ?? null, is_active: is_active ?? null }, type: QueryTypes.UPDATE }
    );

    const [user] = await sequelize.query(
      `SELECT id, name, email, role, is_active, created_at FROM users WHERE id = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    return res.status(200).json(user);
  } catch (err) {
    console.error('[usersController] update error:', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// POST /api/users/:id/reset-password
const resetPassword = async (req, res) => {
  try {
    const { id }            = req.params;
    const temporaryPassword = crypto.randomBytes(5).toString('hex') + 'A1!';
    const hash              = await bcrypt.hash(temporaryPassword, 12);

    await sequelize.query(
      `UPDATE users SET password_hash = :hash, must_change_password = true WHERE id = :id`,
      { replacements: { hash, id }, type: QueryTypes.UPDATE }
    );
    await sequelize.query(
      `UPDATE refresh_tokens SET revoked = true WHERE user_id = :id`,
      { replacements: { id }, type: QueryTypes.UPDATE }
    );

    return res.status(200).json({ temporaryPassword });
  } catch (err) {
    console.error('[usersController] resetPassword error:', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// DELETE /api/users/:id
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (parseInt(id) === req.user.id)
      return res.status(400).json({ message: 'Vous ne pouvez pas supprimer votre propre compte.' });

    // Supprimer les refresh tokens d'abord (contrainte FK)
    await sequelize.query(
      `DELETE FROM refresh_tokens WHERE user_id = :id`,
      { replacements: { id }, type: QueryTypes.DELETE }
    );

    await sequelize.query(
      `DELETE FROM users WHERE id = :id`,
      { replacements: { id }, type: QueryTypes.DELETE }
    );

    return res.status(200).json({ message: 'Utilisateur supprimé.' });
  } catch (err) {
    console.error('[usersController] delete error:', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// POST /api/users/add
const addUser = async (req, res) => {
  try {
    const { name, email, role } = req.body;

    if (!name || !email || !role)
      return res.status(400).json({ message: 'Nom, email et rôle sont obligatoires.' });

    // Vérifier email déjà utilisé
    const [existing] = await sequelize.query(
      `SELECT id FROM users WHERE email = :email LIMIT 1`,
      { replacements: { email: email.toLowerCase().trim() }, type: QueryTypes.SELECT }
    );
    if (existing)
      return res.status(409).json({ message: 'Cet email est déjà utilisé.' });

    // Générer mot de passe temporaire
    const temporaryPassword = crypto.randomBytes(5).toString('hex') + 'A1!';
    const passwordHash      = await bcrypt.hash(temporaryPassword, 12);

    // Créer l'utilisateur
    await sequelize.query(
      `INSERT INTO users (name, email, role, password_hash, is_active, must_change_password, created_at)
       VALUES (:name, :email, :role, :passwordHash, true, true, NOW())`,
      {
        replacements: {
          name:         name.trim(),
          email:        email.toLowerCase().trim(),
          role,
          passwordHash,
        },
        type: QueryTypes.INSERT,
      }
    );

    // ✅ Envoyer email avec identifiants
    try {
      const nameParts = name.trim().split(' ');
      await sendWelcomeEmail({
        to:                email.toLowerCase().trim(),
        firstName:         nameParts[0],
        lastName:          nameParts.slice(1).join(' ') || '',
        role,
        temporaryPassword,
      });
      console.log(`📧 Email envoyé à ${email}`);
    } catch (emailErr) {
      console.error('⚠️ Email non envoyé :', emailErr.message);
    }

    return res.status(201).json({
      message: `Utilisateur ${name} créé avec succès.`,
      temporaryPassword,
    });
  } catch (err) {
    console.error('[usersController] addUser error:', err);
    return res.status(500).json({ message: 'Erreur lors de la création.' });
  }
};

module.exports = { getAll, update, resetPassword, deleteUser, addUser };