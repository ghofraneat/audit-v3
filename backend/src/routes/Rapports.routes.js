// src/routes/rapports.routes.js
const express = require('express');
const { getRapportsStats } = require('../controllers/Rapports.controller');
const { authenticateToken, requireRole } = require('./auth.routes');
const router = express.Router();

router.get('/stats', authenticateToken, requireRole('ADMIN', 'MANAGER', 'SUPERVISEUR'), getRapportsStats);

module.exports = router;