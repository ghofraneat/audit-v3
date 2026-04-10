// src/routes/users.routes.js
const express  = require('express');
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const {
  getMe, updateMe, uploadPhoto,
  getAll, update, resetPassword, deleteUser, addUser,
} = require('../controllers/users.controller');
const { authenticateToken, requireRole } = require('./auth.routes');

const router = express.Router();

// ── Multer — stockage photos profil ───────────────────────────
const photoDir = path.join(__dirname, '../../public/uploads/photos');
if (!fs.existsSync(photoDir)) fs.mkdirSync(photoDir, { recursive: true });

const photoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, photoDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `photo_${req.user.id}_${Date.now()}${ext}`);
  },
});

const photoUpload = multer({
  storage: photoStorage,
  limits:  { fileSize: 3 * 1024 * 1024 }, // 3 MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Format non supporté. Utilisez JPG, PNG ou WebP.'));
  },
});

// ── Route DROPDOWN ────────────────────────────────────────────
router.get('/dropdown', authenticateToken, requireRole('ADMIN','MANAGER','AUDITEUR'), async (req, res) => {
  try {
    const { role } = req.query;
    const { QueryTypes } = require('sequelize');
    const sequelize = require('../config/database');
    let whereClause = `WHERE is_active = true`;
    const replacements = {};
    if (role) {
      const roles = role.split(',').map(r => r.trim().toUpperCase());
      whereClause += ` AND role IN (${roles.map((_, i) => ':role' + i).join(',')})`;
      roles.forEach((r, i) => { replacements['role' + i] = r; });
    }
    const users = await sequelize.query(
      `SELECT id, name, role FROM users ${whereClause}
       ORDER BY CASE role WHEN 'MANAGER' THEN 1 WHEN 'AUDITEUR' THEN 2 ELSE 3 END, name ASC`,
      { replacements, type: QueryTypes.SELECT }
    );
    return res.status(200).json({ users });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
});

// ── Profil personnel (tous rôles connectés) ───────────────────
// GET  /api/users/me        → profil complet
// PUT  /api/users/me        → modifier nom, préférences, régional
// POST /api/users/me/photo  → uploader photo de profil
router.get ('/me',        authenticateToken, getMe);
router.put ('/me',        authenticateToken, updateMe);
router.post('/me/photo',  authenticateToken, photoUpload.single('photo'), uploadPhoto);

// ── Admin seulement ───────────────────────────────────────────
router.get   ('/',                   authenticateToken, requireRole('ADMIN'), getAll);
router.put   ('/:id',                authenticateToken, requireRole('ADMIN'), update);
router.post  ('/:id/reset-password', authenticateToken, requireRole('ADMIN'), resetPassword);
router.delete('/:id',                authenticateToken, requireRole('ADMIN'), deleteUser);
router.post  ('/add',                authenticateToken, requireRole('ADMIN'), addUser);

module.exports = router;