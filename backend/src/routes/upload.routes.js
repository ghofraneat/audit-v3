// src/routes/upload.routes.js
const express = require('express');
const { uploadMiddleware, uploadPhotoResultat, uploadPhotoAction, deletePhoto } = require('../controllers/upload.controller');
const { authenticateToken, requireRole } = require('./auth.routes');
const router = express.Router();

// Upload photos résultat (critère)
router.post('/audit/:auditId/critere/:critereId/photos',
  authenticateToken,
  requireRole('MANAGER','AUDITEUR'),
  uploadMiddleware.array('photos', 5),
  uploadPhotoResultat
);

// Upload photos action
router.post('/action/:actionId/photos',
  authenticateToken,
  requireRole('MANAGER','AUDITEUR'),
  uploadMiddleware.array('photos', 5),
  uploadPhotoAction
);

// Supprimer une photo
router.delete('/photo/:filename',
  authenticateToken,
  requireRole('MANAGER','AUDITEUR','ADMIN'),
  deletePhoto
);

module.exports = router;