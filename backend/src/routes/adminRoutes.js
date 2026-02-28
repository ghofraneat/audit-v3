const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
// Note: Vous devriez ajouter un middleware "isAdmin" ici plus tard pour la sécurité
const authMiddleware = require('../middleware/authMiddleware'); 

router.put('/approve/:id', authMiddleware, adminController.approveUser);
router.delete('/reject/:id', authMiddleware, adminController.rejectUser);

module.exports = router;