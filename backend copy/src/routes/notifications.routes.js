// src/routes/notifications.routes.js
const express = require('express');
const { getNotifications, markAlerteLue, markAllLues } = require('../controllers/notifications.controller');
const { authenticateToken } = require('./auth.routes');

const router = express.Router();

// GET  /api/notifications           → liste filtrée par rôle
// PATCH /api/notifications/:id/lue  → marquer une alerte comme lue
// PATCH /api/notifications/tout-lire→ marquer toutes comme lues

router.get   ('/',            authenticateToken, getNotifications);
router.patch ('/:id/lue',     authenticateToken, markAlerteLue);
router.patch ('/tout-lire',   authenticateToken, markAllLues);

module.exports = router;
