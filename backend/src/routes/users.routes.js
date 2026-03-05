// src/routes/users.routes.js
const express = require('express');
const { getAll, update, resetPassword, deleteUser, addUser } = require('../controllers/users.controller');
const { authenticateToken, requireRole } = require('./auth.routes');
const sequelize  = require('../config/database');
const { QueryTypes } = require('sequelize');

const router = express.Router();

// ── Route DROPDOWN — accessible à MANAGER + AUDITEUR ────────
// GET /api/users/dropdown?role=AUDITEUR,MANAGER
router.get('/dropdown', authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), async (req, res) => {
  try {
    const { role } = req.query;
    let whereClause = `WHERE is_active = true`;
    const replacements = {};

    if (role) {
      const roles = role.split(',').map(r => r.trim().toUpperCase());
      whereClause += ` AND role IN (${roles.map((_, i) => ':role' + i).join(',')})`;
      roles.forEach((r, i) => { replacements['role' + i] = r; });
    }

    const users = await sequelize.query(
      `SELECT id, name, role FROM users ${whereClause}
       ORDER BY CASE role WHEN 'MANAGER' THEN 1 WHEN 'AUDITEUR' THEN 2 ELSE 3 END, name ASC`,
      { replacements, type: QueryTypes.SELECT }
    );
    return res.status(200).json({ users });
  } catch (err) {
    console.error('[users] /dropdown:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
});

// ── Routes ADMIN uniquement ──────────────────────────────────
router.get ('/',                   authenticateToken, requireRole('ADMIN'), getAll);
router.put ('/:id',                authenticateToken, requireRole('ADMIN'), update);
router.post('/:id/reset-password', authenticateToken, requireRole('ADMIN'), resetPassword);
router.delete('/:id',              authenticateToken, requireRole('ADMIN'), deleteUser);
router.post('/add',                authenticateToken, requireRole('ADMIN'), addUser);

module.exports = router;