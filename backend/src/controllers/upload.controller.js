// ============================================================
//  src/controllers/upload.controller.js
//  Gère l'upload de photos pour :
//  - resultats_audit (commentaires avec photo)
//  - actions (photos jointes)
// ============================================================
const multer = require('multer');
const path   = require('path');
const fs     = require('fs');
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

// ── Dossier uploads ───────────────────────────────────────────
const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'photos');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ── Multer config ─────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    const name = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, name);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(ext)) cb(null, true);
  else cb(new Error('Seules les images sont acceptées (jpg, png, webp, gif).'));
};

const uploadMiddleware = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 }, // 5 MB max, 5 fichiers max
  fileFilter,
});

// ── Servir les photos (statique) ──────────────────────────────
// Dans server.js ajouter : app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')))

// ── Upload photo pour un résultat audit (critère) ─────────────
const uploadPhotoResultat = async (req, res) => {
  try {
    const { auditId, critereId } = req.params;
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'Aucune photo reçue.' });
    }

    const urls = req.files.map(f => `/uploads/photos/${f.filename}`);

    // Vérifier si résultat existe
    const [existing] = await sequelize.query(
      `SELECT id, photo_urls FROM resultats_audit WHERE audit_id = :auditId AND critere_id = :critereId`,
      { replacements: { auditId, critereId }, type: QueryTypes.SELECT }
    );

    if (existing) {
      // Fusionner avec photos existantes
      const existingUrls = existing.photo_urls || [];
      const allUrls = [...existingUrls, ...urls].slice(0, 10); // max 10 photos
      await sequelize.query(
        `UPDATE resultats_audit SET photo_urls = :urls WHERE audit_id = :auditId AND critere_id = :critereId`,
        { replacements: { urls: allUrls, auditId, critereId }, type: QueryTypes.UPDATE }
      );
    } else {
      // Créer le résultat avec juste les photos (sera complété lors du vote)
      await sequelize.query(
        `INSERT INTO resultats_audit (audit_id, critere_id, photo_urls, checked_at)
         VALUES (:auditId, :critereId, :urls, NOW())
         ON CONFLICT (audit_id, critere_id) DO UPDATE SET photo_urls = EXCLUDED.photo_urls`,
        { replacements: { auditId, critereId, urls }, type: QueryTypes.INSERT }
      );
    }

    return res.status(200).json({ message: `${urls.length} photo(s) uploadée(s).`, urls });
  } catch (err) {
    // Supprimer les fichiers uploadés en cas d'erreur
    if (req.files) req.files.forEach(f => fs.unlink(f.path, () => {}));
    console.error('[upload] uploadPhotoResultat:', err);
    return res.status(500).json({ message: 'Erreur upload.', detail: err.message });
  }
};

// ── Upload photo pour une action ──────────────────────────────
const uploadPhotoAction = async (req, res) => {
  try {
    const { actionId } = req.params;
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'Aucune photo reçue.' });
    }

    const urls = req.files.map(f => `/uploads/photos/${f.filename}`);

    const [action] = await sequelize.query(
      `SELECT id, photo_urls FROM actions WHERE id = :actionId`,
      { replacements: { actionId }, type: QueryTypes.SELECT }
    );
    if (!action) {
      req.files.forEach(f => fs.unlink(f.path, () => {}));
      return res.status(404).json({ message: 'Action introuvable.' });
    }

    const existingUrls = action.photo_urls || [];
    const allUrls = [...existingUrls, ...urls].slice(0, 10);

    await sequelize.query(
      `UPDATE actions SET photo_urls = :urls WHERE id = :actionId`,
      { replacements: { urls: allUrls, actionId }, type: QueryTypes.UPDATE }
    );

    return res.status(200).json({ message: `${urls.length} photo(s) uploadée(s).`, urls: allUrls });
  } catch (err) {
    if (req.files) req.files.forEach(f => fs.unlink(f.path, () => {}));
    console.error('[upload] uploadPhotoAction:', err);
    return res.status(500).json({ message: 'Erreur upload.', detail: err.message });
  }
};

// ── Supprimer une photo ───────────────────────────────────────
const deletePhoto = async (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(UPLOAD_DIR, filename);

    // Supprimer du disque
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    // Supprimer des URLs en BDD (dans resultats_audit et actions)
    const url = `/uploads/photos/${filename}`;
    await sequelize.query(
      `UPDATE resultats_audit SET photo_urls = array_remove(photo_urls, :url) WHERE :url = ANY(photo_urls)`,
      { replacements: { url }, type: QueryTypes.UPDATE }
    );
    await sequelize.query(
      `UPDATE actions SET photo_urls = array_remove(photo_urls, :url) WHERE :url = ANY(photo_urls)`,
      { replacements: { url }, type: QueryTypes.UPDATE }
    );

    return res.status(200).json({ message: 'Photo supprimée.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur suppression.' });
  }
};

module.exports = { uploadMiddleware, uploadPhotoResultat, uploadPhotoAction, deletePhoto };