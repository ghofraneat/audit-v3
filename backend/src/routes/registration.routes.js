// src/routes/registration.routes.js
const express    = require('express');
const { submit, getAll, accept, refuse, resendWelcome, resendRefusal } = require('../controllers/registration.controller');
const { authenticateToken, requireRole } = require('./auth.routes');

const router = express.Router();

router.post  ('/',                        submit);
router.get   ('/',                        authenticateToken, requireRole('ADMIN', 'MANAGER'), getAll);
router.patch ('/:id/accept',              authenticateToken, requireRole('ADMIN', 'MANAGER'), accept);
router.patch ('/:id/refuse',              authenticateToken, requireRole('ADMIN', 'MANAGER'), refuse);
router.post  ('/:id/resend-welcome',      authenticateToken, requireRole('ADMIN', 'MANAGER'), resendWelcome);
router.post  ('/:id/resend-refusal',      authenticateToken, requireRole('ADMIN', 'MANAGER'), resendRefusal);

module.exports = router;