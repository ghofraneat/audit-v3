// src/routes/commentaires.routes.js
// Utilise la colonne "observations" de la table audits — pas de nouvelle table
const express    = require('express');
const sequelize  = require('../config/database');
const { QueryTypes } = require('sequelize');
const { authenticateToken, requireRole } = require('./auth.routes');

const router = express.Router();
const canAll = requireRole('ADMIN', 'MANAGER', 'AUDITEUR');

// ── GET commentaires (observations) des audits de l'utilisateur ──
router.get('/', authenticateToken, canAll, async (req, res) => {
  try {
    const userId   = req.user.id;
    const userRole = req.user.role;

    let roleFilter = '';
    if (userRole === 'AUDITEUR') roleFilter = `AND a.auditeur_id = :userId`;
    if (userRole === 'MANAGER')  roleFilter = `AND p.manager_id  = :userId`;

    const rows = await sequelize.query(`
      SELECT
        a.id          AS audit_id,
        a.observations AS texte,
        a.type_audit,
        a.completed_at,
        a.score,
        u.name        AS auditeur,
        p.date_planifiee,
        COALESCE(z.name, 'N/A') AS zone,
        COALESCE(e.name, 'N/A') AS equipement
      FROM audits a
      JOIN users u         ON u.id  = a.auditeur_id
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z       ON z.id = e.zone_id
      WHERE a.observations IS NOT NULL
        AND a.observations <> ''
        ${roleFilter}
      ORDER BY a.completed_at DESC`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );

    return res.status(200).json({
      commentaires: rows.map(r => ({
        audit_id:   r.audit_id,
        texte:      r.texte,
        type_audit: r.type_audit,
        zone:       r.zone,
        equipement: r.equipement,
        auditeur:   r.auditeur,
        score:      r.score ? Math.round(parseFloat(r.score)) : null,
        date_audit: r.date_planifiee
          ? new Date(r.date_planifiee).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
          : null,
        completed_at: r.completed_at
          ? new Date(r.completed_at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' ·')
          : null,
      })),
    });
  } catch (err) {
    console.error('[commentaires] GET /:', err);
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH modifier l'observation d'un audit ──────────────────
router.patch('/:auditId', authenticateToken, canAll, async (req, res) => {
  try {
    const { auditId } = req.params;
    const { texte }   = req.body;
    const userId      = req.user.id;
    const userRole    = req.user.role;

    if (!texte?.trim()) return res.status(400).json({ message: 'Texte requis.' });

    // Vérifier accès
    if (userRole === 'AUDITEUR') {
      const [audit] = await sequelize.query(
        `SELECT auditeur_id FROM audits WHERE id = :auditId`,
        { replacements: { auditId }, type: QueryTypes.SELECT }
      );
      if (!audit) return res.status(404).json({ message: 'Audit introuvable.' });
      if (audit.auditeur_id !== userId) return res.status(403).json({ message: 'Accès refusé.' });
    }

    await sequelize.query(
      `UPDATE audits SET observations = :texte WHERE id = :auditId`,
      { replacements: { texte: texte.trim(), auditId }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Commentaire mis à jour.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── DELETE effacer l'observation ─────────────────────────────
router.delete('/:auditId', authenticateToken, canAll, async (req, res) => {
  try {
    const { auditId } = req.params;
    const userId      = req.user.id;
    const userRole    = req.user.role;

    if (userRole === 'AUDITEUR') {
      const [audit] = await sequelize.query(
        `SELECT auditeur_id FROM audits WHERE id = :auditId`,
        { replacements: { auditId }, type: QueryTypes.SELECT }
      );
      if (!audit) return res.status(404).json({ message: 'Audit introuvable.' });
      if (audit.auditeur_id !== userId) return res.status(403).json({ message: 'Accès refusé.' });
    }

    await sequelize.query(
      `UPDATE audits SET observations = NULL WHERE id = :auditId`,
      { replacements: { auditId }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Commentaire supprimé.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

module.exports = router;