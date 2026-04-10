// src/routes/audit_execution.routes.js
const express = require('express');
const router  = express.Router();
const { authenticateToken } = require('./auth.routes');
const {
  getAuditExecution,
  getAuditByAuditId,
  lancerAudit,
  sauvegarderReponse,
  ajouterAction,
  cloturerAudit,
} = require('../controllers/audit_execution.controller');

router.use(authenticateToken);

//router.get('/by-audit/:auditId',             getAuditByAuditId);
router.get('/:planifId',                     getAuditExecution);
router.post('/:planifId/lancer',             lancerAudit);
router.patch('/:auditId/reponse/:critereId', sauvegarderReponse);
router.post('/:auditId/actions',             ajouterAction);
router.post('/:auditId/cloturer',            cloturerAudit);

module.exports = router;
