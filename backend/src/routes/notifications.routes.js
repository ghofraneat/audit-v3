// src/routes/notifications.routes.js
const express = require('express');
const { getNotifications, markAlerteLue, markAllLues } = require('../controllers/notifications.controller');
const { authenticateToken } = require('./auth.routes');
const router = express.Router();

router.get('/',              authenticateToken, getNotifications);
router.patch('/:id/lue',    authenticateToken, markAlerteLue);
router.patch('/mark-all-lues', authenticateToken, markAllLues);

module.exports = router;