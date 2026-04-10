// ============================================================
// src/controllers/Actions.controller.js
// ============================================================

const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

const getActionsStats = async (req, res) => {
  try {

    // ── KPIs ──────────────────────────────────────────────────
    const [kpis] = await sequelize.query(
      `SELECT
        COUNT(*) AS "total",
        COUNT(*) FILTER (WHERE statut = 'CLOTUREE') AS "cloturees",
        COUNT(*) FILTER (
          WHERE statut IN ('OUVERTE','EN_COURS')
          AND date_limite < NOW()
        ) AS "enRetard",
        ROUND(AVG(
          EXTRACT(EPOCH FROM (COALESCE(date_cloture, NOW()) - created_at)) / 86400
        )::numeric, 1) AS "delaiMoyen"
      FROM actions`,
      { type: QueryTypes.SELECT }
    );

    const total = Number(kpis.total) || 0;
    const clotures = Number(kpis.cloturees) || 0;
    const enRetard = Number(kpis.enRetard) || 0;
    const onTime = total - enRetard;

    const tauxCloture = total > 0
      ? Math.round((clotures / total) * 100)
      : 0;

    // ── Liste des actions ─────────────────────────────────────
    const actions = await sequelize.query(
      `SELECT
        act.id,
        act.description,
        act.type,
        act.statut,
        act.responsable_id,
        act.date_limite,
        act.created_at,
        u.name AS responsable,
        a.type_audit AS audit_type,
        COALESCE(e.name, 'N/A') AS equipement,
        COALESCE(z.name, 'N/A') AS zone,
        CASE
          WHEN act.statut IN ('OUVERTE','EN_COURS')
          AND act.date_limite < NOW()
          THEN true
          ELSE false
        END AS overdue
      FROM actions act
      LEFT JOIN users u ON u.id = act.responsable_id
      LEFT JOIN audits a ON a.id = act.audit_id
      LEFT JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      ORDER BY
        CASE act.statut
          WHEN 'OUVERTE' THEN 1
          WHEN 'EN_COURS' THEN 2
          ELSE 3
        END,
        act.date_limite ASC NULLS LAST`,
      { type: QueryTypes.SELECT }
    );

    // ── Format date ───────────────────────────────────────────
    const formatDate = (date) => {
      if (!date) return null;
      return new Date(date).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    };

    // ── Réponse API ───────────────────────────────────────────
    return res.status(200).json({
      kpis: {
        tauxCloture,
        enRetard,
        onTime,
        delaiMoyen: Number(kpis.delaiMoyen) || 0,
        total
      },

      actions: actions.map(a => ({
        id: a.id,
        description: a.description,
        type: a.type,
        statut: a.statut,
        responsable: a.responsable || 'N/A',
        responsableId: a.responsable_id || null,
        auditType: a.audit_type,
        equipement: a.equipement,
        zone: a.zone,
        dateLimite: formatDate(a.date_limite),
        createdAt: formatDate(a.created_at),
        overdue: a.overdue
      }))
    });

  } catch (error) {
    console.error('[actionsController] error:', error);
    return res.status(500).json({
      message: 'Erreur interne du serveur.'
    });
  }
};

module.exports = {
  getActionsStats
};