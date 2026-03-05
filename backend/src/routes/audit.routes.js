const express = require('express');
const router = express.Router();
const { demarrerAudit, getLignesAudit, validerLigne } = require('../controllers/audit.controller');
const { authenticateToken } = require('./auth.routes');

// Lancer l'audit
router.post('/demarrer', authenticateToken, demarrerAudit);
// Récupérer les lignes à remplir
router.get('/:audit_id/lignes', authenticateToken, getLignesAudit);
// Sauvegarder une réponse sur une ligne
router.put('/valider-ligne', authenticateToken, validerLigne);

module.exports = router;