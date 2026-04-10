// ============================================================
//  src/routes/dashboard.routes.js  — VERSION COMPLÈTE CORRIGÉE
// ============================================================
const express = require('express');
const { getStats, getSuperviseurStats } = require('../controllers/dashboard.controller');
const { authenticateToken, requireRole } = require('./auth.routes');
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');
const router = express.Router();

// ── ADMIN ────────────────────────────────────────────────────
router.get('/stats', authenticateToken, requireRole('ADMIN'), getStats);

// ── SUPERVISEUR ──────────────────────────────────────────────
router.get('/superviseur/stats', authenticateToken, requireRole('ADMIN', 'MANAGER', 'SUPERVISEUR'), getSuperviseurStats);

// ── MANAGER dashboard ────────────────────────────────────────
router.get('/manager/stats', authenticateToken, requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const managerId = req.user.id;

    // KPIs principaux
    const [kpis] = await sequelize.query(`
      SELECT
        COUNT(DISTINCT p.id) FILTER (WHERE a.statut = 'EN_COURS')                        AS audits_en_cours,
        COUNT(DISTINCT p.id) FILTER (WHERE p.statut = 'PLANIFIE')                         AS audits_planifies,
        COUNT(DISTINCT p.id) FILTER (WHERE a.statut = 'CLOTURE')                          AS audits_clotures,
        COUNT(DISTINCT ra.id) FILTER (WHERE ra.reponse = 'NON_CONFORME')                  AS non_conformites,
        COUNT(DISTINCT act.id) FILTER (WHERE act.statut IN ('OUVERTE','EN_COURS'))         AS actions_ouvertes,
        COALESCE(ROUND(AVG(a.score) FILTER (WHERE a.statut = 'CLOTURE')::numeric, 1), 0)  AS score_moyen
      FROM planifications p
      LEFT JOIN audits a          ON a.planification_id = p.id
      LEFT JOIN resultats_audit ra ON ra.audit_id = a.id
      LEFT JOIN actions act        ON act.audit_id = a.id
      WHERE p.manager_id = :managerId`,
      { replacements: { managerId }, type: QueryTypes.SELECT }
    );

    // Évolution mensuelle (6 mois) — planifié vs réalisé
    const evolution = await sequelize.query(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', p.date_planifiee), 'Mon') AS name,
        COUNT(p.id)                                            AS planned,
        COUNT(a.id) FILTER (WHERE a.statut = 'CLOTURE')       AS completed
      FROM planifications p
      LEFT JOIN audits a ON a.planification_id = p.id
      WHERE p.manager_id = :managerId
        AND p.date_planifiee >= NOW() - INTERVAL '6 months'
      GROUP BY DATE_TRUNC('month', p.date_planifiee)
      ORDER BY DATE_TRUNC('month', p.date_planifiee)`,
      { replacements: { managerId }, type: QueryTypes.SELECT }
    );

    // Missions récentes (10 dernières)
    const missions = await sequelize.query(`
      SELECT
        p.id,
        p.type_audit                          AS type,
        p.statut                              AS plan_statut,
        COALESCE(e.name, 'N/A')               AS entity,
        COALESCE(z.name, 'N/A')               AS zone,
        u.name                                AS auditeur,
        a.statut                              AS audit_statut,
        COALESCE(a.score, 0)                  AS score,
        p.date_planifiee
      FROM planifications p
      JOIN users u              ON u.id = p.auditeur_id
      LEFT JOIN equipements e   ON e.id = p.equipement_id
      LEFT JOIN zones z         ON z.id = e.zone_id
      LEFT JOIN audits a        ON a.planification_id = p.id
      WHERE p.manager_id = :managerId
      ORDER BY p.date_planifiee DESC
      LIMIT 10`,
      { replacements: { managerId }, type: QueryTypes.SELECT }
    );

    // Top auditeurs (score moyen)
    const topAuditeurs = await sequelize.query(`
      SELECT
        u.name,
        u.id,
        COUNT(a.id) FILTER (WHERE a.statut = 'CLOTURE')                                   AS nb_audits,
        COALESCE(ROUND(AVG(a.score) FILTER (WHERE a.statut = 'CLOTURE')::numeric, 0), 0)  AS score_moyen
      FROM planifications p
      JOIN users u     ON u.id = p.auditeur_id
      LEFT JOIN audits a ON a.planification_id = p.id
      WHERE p.manager_id = :managerId
      GROUP BY u.id, u.name
      ORDER BY score_moyen DESC
      LIMIT 5`,
      { replacements: { managerId }, type: QueryTypes.SELECT }
    );

    // Prochain audit planifié
    const [nextAudit] = await sequelize.query(`
      SELECT
        p.id,
        p.type_audit,
        p.date_planifiee,
        u.name AS auditeur,
        COALESCE(e.name, 'N/A') AS equipement,
        COALESCE(z.name, 'N/A') AS zone
      FROM planifications p
      JOIN users u            ON u.id = p.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z       ON z.id = e.zone_id
      WHERE p.manager_id = :managerId
        AND p.statut = 'PLANIFIE'
        AND p.date_planifiee >= NOW()
      ORDER BY p.date_planifiee ASC
      LIMIT 1`,
      { replacements: { managerId }, type: QueryTypes.SELECT }
    );

    // Audits avec date planifiée ce mois (calendrier)
    const calendarEvents = await sequelize.query(`
      SELECT
        EXTRACT(DAY FROM p.date_planifiee)::int AS day,
        p.type_audit,
        COALESCE(e.name, 'N/A') AS equipement,
        a.statut
      FROM planifications p
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN audits a      ON a.planification_id = p.id
      WHERE p.manager_id = :managerId
        AND DATE_TRUNC('month', p.date_planifiee) = DATE_TRUNC('month', NOW())`,
      { replacements: { managerId }, type: QueryTypes.SELECT }
    );

    return res.status(200).json({
      kpis: {
        auditsEnCours:   parseInt(kpis.audits_en_cours)   || 0,
        auditsPlanifies: parseInt(kpis.audits_planifies)  || 0,
        auditsClotures:  parseInt(kpis.audits_clotures)   || 0,
        nonConformites:  parseInt(kpis.non_conformites)   || 0,
        actionsOuvertes: parseInt(kpis.actions_ouvertes)  || 0,
        scoreMoyen:      parseFloat(kpis.score_moyen)     || 0,
      },
      evolution: evolution.map(e => ({
        name:      e.name,
        completed: parseInt(e.completed) || 0,
        planned:   parseInt(e.planned)   || 0,
      })),
      missions: missions.map(m => ({
        id:          m.id,
        entity:      m.entity,
        zone:        m.zone,
        auditeur:    m.auditeur,
        type:        m.type,
        statut:      m.audit_statut || m.plan_statut,
        score:       parseInt(m.score) || 0,
        date:        m.date_planifiee,
      })),
      topAuditeurs: topAuditeurs.map(a => ({
        id:        a.id,
        name:      a.name,
        nbAudits:  parseInt(a.nb_audits)   || 0,
        score:     parseInt(a.score_moyen) || 0,
      })),
      nextAudit: nextAudit || null,
      calendarEvents,
    });
  } catch (err) {
    console.error('[dashboard] manager/stats:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
});

module.exports = router;