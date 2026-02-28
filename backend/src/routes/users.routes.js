// src/routes/users.routes.js
const express    = require('express');
const { getAll, update, resetPassword, deleteUser } = require('../controllers/users.controller');
const { authenticateToken, requireRole } = require('./auth.routes');

const router = express.Router();

// Toutes les routes users nécessitent ADMIN
router.get ('/',               authenticateToken, requireRole('ADMIN'), getAll);
router.put ('/:id',            authenticateToken, requireRole('ADMIN'), update);
router.post('/:id/reset-password', authenticateToken, requireRole('ADMIN'), resetPassword);
router.delete('/:id',          authenticateToken, requireRole('ADMIN'), deleteUser);

module.exports = router;