// src/routes/planification.routes.js
const express = require('express');
const { getCalendrier, creerMission, annulerMission, previewExcel, upload } = require('../controllers/planification.controller');
const { getAuditExecution, lancerAudit, sauvegarderReponse, ajouterAction, cloturerAudit } = require('../controllers/audit_execution.controller');
const { runSSHCritere, runSSHAll, getSSHSessions } = require('../controllers/ssh_execution.controller');
const { authenticateToken, requireRole } = require('./auth.routes');
const router = express.Router();

// Planification
router.get('/',                authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), getCalendrier);
router.post('/',               authenticateToken, requireRole('MANAGER'), upload.single('checklist_file'), creerMission);
router.post('/preview',        authenticateToken, requireRole('MANAGER'), upload.single('checklist_file'), previewExcel);
router.post('/preview-excel',  authenticateToken, requireRole('MANAGER'), upload.single('checklist_file'), previewExcel);
router.delete('/:id',          authenticateToken, requireRole('MANAGER'), annulerMission);

// Exécution audit
router.get('/:planifId/execution',                      authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), getAuditExecution);
router.post('/:planifId/lancer',                        authenticateToken, requireRole('MANAGER','AUDITEUR'), lancerAudit);
router.patch('/audit/:auditId/critere/:critereId',      authenticateToken, requireRole('MANAGER','AUDITEUR'), sauvegarderReponse);
router.post('/audit/:auditId/action',                   authenticateToken, requireRole('MANAGER','AUDITEUR'), ajouterAction);
router.post('/audit/:auditId/cloturer',                 authenticateToken, requireRole('MANAGER','AUDITEUR'), cloturerAudit);

// SSH Execution
router.post('/audit/:auditId/critere/:critereId/ssh-run', authenticateToken, requireRole('MANAGER','AUDITEUR'), runSSHCritere);
router.post('/audit/:auditId/ssh-run-all',                authenticateToken, requireRole('MANAGER','AUDITEUR'), runSSHAll);
router.get('/audit/:auditId/ssh-sessions',                authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), getSSHSessions);

module.exports = router;