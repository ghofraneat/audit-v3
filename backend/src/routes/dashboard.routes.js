// ============================================================
//  src/routes/dashboard.routes.js
// ============================================================
const express = require('express');
const { getStats, getSuperviseurStats } = require('../controllers/dashboard.controller');
const { authenticateToken, requireRole } = require('./auth.routes');
const router = express.Router();

// ADMIN
router.get('/stats',             authenticateToken, requireRole('ADMIN'), getStats);



module.exports = router;
// SUPERVISEUR / MANAGER
router.get('/superviseur/stats', authenticateToken, requireRole('ADMIN', 'MANAGER', 'SUPERVISEUR'), getSuperviseurStats);

module.exports = router;