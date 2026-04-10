// src/routes/missions.routes.js
const express = require('express');
const { getMissions, getMissionDetail, lancerAudit, supprimerMission, exportMissions } = require('../controllers/missions.controller');
const { authenticateToken, requireRole } = require('./auth.routes');
const router = express.Router();

router.get('/',           authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), getMissions);
router.get('/export',     authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), exportMissions);
router.get('/:id',        authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), getMissionDetail);
router.post('/:id/lancer',authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), lancerAudit);
router.delete('/:id',     authenticateToken, requireRole('ADMIN','MANAGER'),            supprimerMission);

module.exports = router;