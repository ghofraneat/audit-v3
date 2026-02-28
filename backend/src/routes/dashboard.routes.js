// ============================================================
//  src/routes/dashboard.routes.js
// ============================================================

const express = require('express');
const { getDashboardStats } = require('../controllers/dashboard.controller');
const { authenticateToken, requireRole } = require('./auth.routes');

const router = express.Router();

// ✅ Protégé : Vérifie le token ET le rôle ADMIN
router.get('/stats', authenticateToken, requireRole('ADMIN'), getDashboardStats);

module.exports = router;