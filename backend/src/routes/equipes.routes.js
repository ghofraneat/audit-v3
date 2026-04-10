// src/routes/equipes.routes.js — v2 (CORRIGÉ: auteur des actions affiché correctement)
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

    // ✅ Commentaires des résultats d'audit — JOIN sur ra.saisi_par (qui a saisi la réponse)
    // Si saisi_par est NULL, fallback sur l'auditeur de la planification
    const commentaires = await sequelize.query(`
      SELECT
        ra.commentaire                              AS texte,
        COALESCE(u_saisi.id, u_aud.id)             AS auditeur_id,
        COALESCE(u_saisi.name, u_aud.name)         AS auditeur_name,
        c.libelle                                   AS critere,
        cl.name                                     AS checklist,
        COALESCE(z.name, 'N/A')                    AS zone,
        ra.reponse,
        ra.checked_at                               AS date,
        'AUDIT'                                     AS source,
        a.id                                        AS audit_id
      FROM resultats_audit ra
      JOIN audits a           ON a.id  = ra.audit_id
      JOIN planifications p   ON p.id  = a.planification_id
      JOIN checklists cl      ON cl.id = p.checklist_id
      JOIN criteres c         ON c.id  = ra.critere_id
      -- ✅ FIX: on joint d'abord sur saisi_par (qui a vraiment écrit le commentaire)
      LEFT JOIN users u_saisi ON u_saisi.id = ra.saisi_par
      -- ✅ FIX: fallback sur l'auditeur de la planif si saisi_par est NULL
      LEFT JOIN users u_aud   ON u_aud.id   = a.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z       ON z.id = e.zone_id
      WHERE ra.commentaire IS NOT NULL AND ra.commentaire != ''
      ORDER BY ra.checked_at DESC
      LIMIT 100`,
      { type: QueryTypes.SELECT }
    );

    // ✅ Commentaires des actions — JOIN sur created_by ET fallback sur auditeur_id
    const actionsCommentaires = await sequelize.query(`
      SELECT
        act.description                                         AS texte,
        -- ✅ FIX: on essaie created_by d'abord, puis l'auditeur de l'audit
        COALESCE(u_creator.id, u_aud.id)                       AS auditeur_id,
        COALESCE(u_creator.name, u_aud.name)                   AS auditeur_name,
        act.type                                                AS critere,
        'Action'                                                AS checklist,
        COALESCE(act.zone_label, z.name, 'N/A')               AS zone,
        act.statut                                              AS reponse,
        act.created_at                                          AS date,
        'ACTION'                                                AS source,
        act.audit_id                                            AS audit_id
      FROM actions act
      LEFT JOIN audits a           ON a.id  = act.audit_id
      LEFT JOIN planifications p   ON p.id  = a.planification_id
      -- ✅ FIX: JOIN sur created_by (l'auteur réel de l'action)
      LEFT JOIN users u_creator    ON u_creator.id = act.created_by
      -- ✅ FIX: fallback sur l'auditeur de l'audit si created_by est NULL
      LEFT JOIN users u_aud        ON u_aud.id     = a.auditeur_id
      LEFT JOIN equipements e      ON e.id = p.equipement_id
      LEFT JOIN zones z            ON z.id = e.zone_id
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