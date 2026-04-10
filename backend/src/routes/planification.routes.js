// src/routes/planification.routes.js — v5 corrigé
const express = require('express');
const {
  getCalendrier, creerMission, annulerMission, previewExcel, upload,
  getOverdueAudits, reassignMission, rescheduleMission,
} = require('../controllers/planification.controller');
const { getAuditExecution, lancerAudit, sauvegarderReponse, ajouterAction, cloturerAudit } = require('../controllers/audit_execution.controller');

// ✅ testSSH ajouté ici
const { runSSHCritere, runSSHAll, getSSHSessions, testSSH } = require('../controllers/ssh_execution.controller');

const { authenticateToken, requireRole } = require('./auth.routes');
const router = express.Router();

// ── Planification ──────────────────────────────────────────────────────────
router.get('/',                authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), getCalendrier);
router.post('/',               authenticateToken, requireRole('MANAGER'), upload.single('checklist_file'), creerMission);
router.post('/preview',        authenticateToken, requireRole('MANAGER'), upload.single('checklist_file'), previewExcel);
router.post('/preview-excel',  authenticateToken, requireRole('MANAGER'), upload.single('checklist_file'), previewExcel);
router.delete('/:id',          authenticateToken, requireRole('MANAGER'), annulerMission);

// ── Audits en retard ───────────────────────────────────────────────────────
router.get('/overdue',          authenticateToken, requireRole('ADMIN','MANAGER'), getOverdueAudits);
router.patch('/:id/reassign',   authenticateToken, requireRole('ADMIN','MANAGER'), reassignMission);
router.patch('/:id/reschedule', authenticateToken, requireRole('ADMIN','MANAGER'), rescheduleMission);

// ── SSH Test ───────────────────────────────────────────────────────────────
// ✅ testSSH maintenant défini, plus d'erreur
router.post('/ssh/test',        authenticateToken, testSSH);

// ── Exécution audit ────────────────────────────────────────────────────────
router.get('/:planifId/execution',                    authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), getAuditExecution);
router.post('/:planifId/lancer',                      authenticateToken, requireRole('MANAGER','AUDITEUR'), lancerAudit);
router.patch('/audit/:auditId/critere/:critereId',    authenticateToken, requireRole('MANAGER','AUDITEUR'), sauvegarderReponse);
router.post('/audit/:auditId/action',                 authenticateToken, requireRole('MANAGER','AUDITEUR'), ajouterAction);
router.post('/audit/:auditId/cloturer',               authenticateToken, requireRole('MANAGER','AUDITEUR'), cloturerAudit);

// ── SSH Execution ──────────────────────────────────────────────────────────
router.post('/audit/:auditId/critere/:critereId/ssh-run', authenticateToken, requireRole('MANAGER','AUDITEUR'), runSSHCritere);
router.post('/audit/:auditId/ssh-run-all',                authenticateToken, requireRole('MANAGER','AUDITEUR'), runSSHAll);
router.get('/audit/:auditId/ssh-sessions',                authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), getSSHSessions);

module.exports = router;