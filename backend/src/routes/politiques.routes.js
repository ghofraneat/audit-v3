const express    = require('express');
const router     = express.Router();
const ctrl       = require('../controllers/politiques.controller');
const { authMiddleware } = require('../middleware/auth.middleware');

router.get('/',          authMiddleware, ctrl.getAll);
router.post('/run/:id',  authMiddleware, ctrl.runOne);
router.post('/run-all',  authMiddleware, ctrl.runAll);
router.get('/results',   authMiddleware, ctrl.getResults);
router.post('/test-ssh', authMiddleware, ctrl.testSSH);
router.get('/history', authMiddleware, ctrl.getHistory);
module.exports = router;




