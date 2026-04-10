// src/routes/ssh.routes.js
// Routes SSH séparées (test de connexion, sessions actives)
const express = require('express');
const { authenticateToken, requireRole } = require('./auth.routes');
const { testSSH, getSSHSessions } = require('../controllers/ssh_execution.controller');

const router = express.Router();

// Tester une connexion SSH (utilisé dans SSHConnectModal.tsx)
router.post('/test', authenticateToken, requireRole('MANAGER', 'AUDITEUR'), testSSH);

// Voir les sessions SSH actives (admin/debug)
router.get('/sessions', authenticateToken, requireRole('ADMIN', 'MANAGER'), getSSHSessions);

module.exports = router;