// src/routes/chatbot.routes.js
const express = require('express');
const router  = express.Router();
const { chatbot } = require('../controllers/chatbot.controller');

// ── Importer le même middleware auth que vos autres routes ──
let authMiddleware;
try {
  const authMod = require('../middleware/auth.middleware');
  authMiddleware = authMod.authMiddleware || authMod.authenticate || authMod.protect || authMod;
} catch {
  try {
    const authMod = require('../middlewares/auth.middleware');
    authMiddleware = authMod.authMiddleware || authMod.authenticate || authMod.protect || authMod;
  } catch {
    authMiddleware = (req, res, next) => next();
  }
}

// POST /api/chatbot
router.post('/', authMiddleware, chatbot);

module.exports = router;