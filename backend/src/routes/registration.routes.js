// ============================================================
//  src/routes/registration.routes.js
// ============================================================

const express    = require('express');
// ✅ Ajout de deleteUser dans l'import
const { submit, getAll, accept, refuse, deleteUser } = require('../controllers/registration.controller');
const { authenticateToken, requireRole } = require('./auth.routes');

const router = express.Router();

// ✅ Public — soumettre une demande (pas de token requis)
router.post('/', submit);

// ✅ Protégé ADMIN/MANAGER — lister, accepter, refuser
router.get ('/',             authenticateToken, requireRole('ADMIN', 'MANAGER'), getAll);
router.patch('/:id/accept',  authenticateToken, requireRole('ADMIN', 'MANAGER'), accept);
router.patch('/:id/refuse',  authenticateToken, requireRole('ADMIN', 'MANAGER'), refuse);

// ✅ SOLUTION : NOUVELLE ROUTE POUR SUPPRIMER UTILISATEUR (Protégé ADMIN uniquement)
router.delete('/users/:id', authenticateToken, requireRole('ADMIN'), deleteUser);

module.exports = router;