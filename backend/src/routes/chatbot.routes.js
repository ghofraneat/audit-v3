// src/routes/chatbot.routes.js
const express = require('express');
const router  = express.Router();
const { chatbot } = require('../controllers/chatbot.controller');
const { authenticateToken } = require('./auth.routes');

// POST /api/chatbot
router.post('/', authenticateToken, chatbot);

module.exports = router;