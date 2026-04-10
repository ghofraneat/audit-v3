// src/routes/equipes.routes.js
const express    = require('express');
const router     = express.Router();
const sequelize  = require('../config/database');
const { QueryTypes } = require('sequelize');
const { authenticateToken } = require('./auth.routes');

// GET /api/equipes — accessible à tout utilisateur authentifié
router.get('/', authenticateToken, async (req, res) => {
  try {
    const managers = await sequelize.query(`
      SELECT id, name, email, role, is_active, last_login, xp, level, streak, badges
      FROM users
      WHERE role = 'MANAGER' AND is_active = true
      ORDER BY name ASC`,
      { type: QueryTypes.SELECT }
    );

    const auditeurs = await sequelize.query(`
      SELECT
        u.id, u.name, u.email, u.role, u.is_active,
        u.last_login, u.xp, u.level, u.streak, u.badges,
        COUNT(DISTINCT a.id)                                           AS nb_audits,
        COUNT(DISTINCT CASE WHEN a.statut = 'CLOTURE' THEN a.id END)  AS nb_clotures,
        ROUND(AVG(CASE WHEN a.statut = 'CLOTURE' THEN a.score END))   AS score_moyen,
        MAX(p.manager_id)                                              AS manager_id
      FROM users u
      LEFT JOIN planifications p ON p.auditeur_id = u.id
      LEFT JOIN audits a         ON a.planification_id = p.id
      WHERE u.role = 'AUDITEUR' AND u.is_active = true
      GROUP BY u.id
      ORDER BY u.name ASC`,
      { type: QueryTypes.SELECT }
    );

    const commentaires = await sequelize.query(`
      SELECT
        ra.commentaire            AS texte,
        u.id                      AS auditeur_id,
        u.name                    AS auditeur_name,
        c.libelle                 AS critere,
        cl.name                   AS checklist,
        COALESCE(z.name, 'N/A')   AS zone,
        ra.reponse,
        ra.checked_at             AS date,
        'AUDIT'                   AS source,
        a.id                      AS audit_id
      FROM resultats_audit ra
      JOIN audits a          ON a.id  = ra.audit_id
      JOIN planifications p  ON p.id  = a.planification_id
      JOIN checklists cl     ON cl.id = p.checklist_id
      JOIN criteres c        ON c.id  = ra.critere_id
      JOIN users u           ON u.id  = a.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z       ON z.id = e.zone_id
      WHERE ra.commentaire IS NOT NULL AND ra.commentaire != ''
      ORDER BY ra.checked_at DESC
      LIMIT 100`,
      { type: QueryTypes.SELECT }
    );

    const actionsCommentaires = await sequelize.query(`
      SELECT
        act.description                          AS texte,
        u.id                                     AS auditeur_id,
        u.name                                   AS auditeur_name,
        act.type                                 AS critere,
        'Action'                                 AS checklist,
        COALESCE(act.zone_label, z.name, 'N/A') AS zone,
        act.statut                               AS reponse,
        act.created_at                           AS date,
        'ACTION'                                 AS source,
        act.audit_id                             AS audit_id
      FROM actions act
      LEFT JOIN audits a         ON a.id  = act.audit_id
      LEFT JOIN planifications p ON p.id  = a.planification_id
      LEFT JOIN users u          ON u.id  = act.created_by
      LEFT JOIN equipements e    ON e.id  = p.equipement_id
      LEFT JOIN zones z          ON z.id  = e.zone_id
      WHERE act.description IS NOT NULL
      ORDER BY act.created_at DESC
      LIMIT 50`,
      { type: QueryTypes.SELECT }
    );

    const [stats] = await sequelize.query(`
      SELECT
        COUNT(DISTINCT CASE WHEN role = 'AUDITEUR' THEN id END)               AS nb_auditeurs,
        COUNT(DISTINCT CASE WHEN role = 'MANAGER'  THEN id END)               AS nb_managers,
        COUNT(DISTINCT CASE WHEN role = 'AUDITEUR' AND is_active THEN id END) AS auditeurs_actifs
      FROM users`,
      { type: QueryTypes.SELECT }
    );

    const allCommentaires = [...commentaires, ...actionsCommentaires]
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    return res.status(200).json({
      managers,
      auditeurs,
      commentaires: allCommentaires,
      stats,
    });
  } catch (err) {
    console.error('[equipes] GET /:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
});

// GET /api/equipes/auditeur/:id/commentaires
router.get('/auditeur/:id/commentaires', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const commentaires = await sequelize.query(`
      SELECT
        ra.commentaire AS texte,
        c.libelle      AS critere,
        cl.name        AS checklist,
        ra.reponse,
        ra.checked_at  AS date,
        COALESCE(z.name, 'N/A') AS zone
      FROM resultats_audit ra
      JOIN audits a         ON a.id  = ra.audit_id
      JOIN planifications p ON p.id  = a.planification_id
      JOIN checklists cl    ON cl.id = p.checklist_id
      JOIN criteres c       ON c.id  = ra.critere_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z       ON z.id = e.zone_id
      WHERE a.auditeur_id = :id
        AND ra.commentaire IS NOT NULL AND ra.commentaire != ''
      ORDER BY ra.checked_at DESC`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    return res.status(200).json({ commentaires });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
});

module.exports = router;