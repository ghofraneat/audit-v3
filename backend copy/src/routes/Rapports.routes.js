// rapports.routes.js — v3
const express = require('express');
const router  = express.Router();
const { authenticateToken, requireRole } = require('./auth.routes');
const {
  getRapportsStats,
  getAuditsClotures,
  listRapports,
  getRapportDetail,
  generateRapport,
  updateRapport,
  updateNCGravite,
} = require('../controllers/Rapports.controller');
const auth     = authenticateToken;
const mgrOnly  = [authenticateToken, requireRole('ADMIN', 'MANAGER', 'SUPERVISEUR')];

// IMPORTANT: routes spécifiques AVANT /:id
router.get('/stats',                           auth,    getRapportsStats);
router.get('/list',                            auth,    listRapports);
router.get('/audits-clotures',                 auth,    getAuditsClotures);
router.post('/generate/:auditId',              mgrOnly, generateRapport);
router.get('/:id',                             auth,    getRapportDetail);
router.put('/:id',                             mgrOnly, updateRapport);
router.put('/:rapportId/nc/:ncId/gravite',     mgrOnly, updateNCGravite);

module.exports = router;