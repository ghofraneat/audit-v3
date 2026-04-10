// src/routes/cartographie.routes.js
const express = require('express');
const {
  getCartographie,
  createZone, updateZone, deleteZone,
  createLigne, updateLigne, deleteLigne,
  createEquipement, updateEquipement, deleteEquipement,
} = require('../controllers/cartographie.controller');
const { authenticateToken, requireRole } = require('./auth.routes');

const router  = express.Router();
const canEdit = requireRole('ADMIN','MANAGER');
const canView = requireRole('ADMIN','MANAGER','AUDITEUR');

router.get('/',                         authenticateToken, canView, getCartographie);
router.post('/zones',                   authenticateToken, canEdit, createZone);
router.put('/zones/:id',                authenticateToken, canEdit, updateZone);
router.delete('/zones/:id',             authenticateToken, canEdit, deleteZone);
router.post('/lignes',                  authenticateToken, canEdit, createLigne);
router.put('/lignes/:id',               authenticateToken, canEdit, updateLigne);
router.delete('/lignes/:id',            authenticateToken, canEdit, deleteLigne);
router.post('/equipements',             authenticateToken, canEdit, createEquipement);
router.put('/equipements/:id',          authenticateToken, canEdit, updateEquipement);
router.delete('/equipements/:id',       authenticateToken, canEdit, deleteEquipement);

module.exports = router;