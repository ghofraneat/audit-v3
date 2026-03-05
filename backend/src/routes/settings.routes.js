// src/routes/settings.routes.js
const express      = require('express');
const { getSettings, updateSettings } = require('../controllers/settings.controller');
const { authenticateToken, requireRole } = require('./auth.routes');

const router = express.Router();

router.get ('/', authenticateToken, requireRole('ADMIN'), getSettings);
router.put ('/', authenticateToken, requireRole('ADMIN'), updateSettings);

module.exports = router;