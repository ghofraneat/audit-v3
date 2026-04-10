// src/routes/tracker.routes.js
const express = require('express');
const { getTrackerData } = require('../controllers/tracker.controller');
const { authenticateToken, requireRole } = require('./auth.routes');
const router = express.Router();

router.get('/', authenticateToken, requireRole('ADMIN', 'MANAGER'), getTrackerData);

module.exports = router;