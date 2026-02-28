// src/controllers/users.controller.js
const sequelize     = require('../config/database');
const { QueryTypes } = require('sequelize');
const bcrypt        = require('bcryptjs');
const crypto        = require('crypto');

// GET /api/users
const getAll = async (req, res) => {
  try {
    const users = await sequelize.query(
      `SELECT id, name, email, role, is_active, must_change_password, created_at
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
    const { id }                  = req.params;
    const { role, is_active }     = req.body;

    await sequelize.query(
      `UPDATE users SET role = COALESCE(:role, role), is_active = COALESCE(:is_active, is_active)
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
    const { id } = req.params;
    const temporaryPassword = crypto.randomBytes(5).toString('hex') + 'A1!';
    const hash = await bcrypt.hash(temporaryPassword, 12);

    await sequelize.query(
      `UPDATE users SET password_hash = :hash, must_change_password = true WHERE id = :id`,
      { replacements: { hash, id }, type: QueryTypes.UPDATE }
    );

    // Révoquer tous les refresh tokens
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

    // Ne pas supprimer son propre compte
    if (parseInt(id) === req.user.id)
      return res.status(400).json({ message: 'Vous ne pouvez pas supprimer votre propre compte.' });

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

module.exports = { getAll, update, resetPassword, deleteUser };