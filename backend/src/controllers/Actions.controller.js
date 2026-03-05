// ============================================================
//  src/controllers/actions.controller.js
// ============================================================
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

const getActionsStats = async (req, res) => {
  try {

    // ── KPIs ──────────────────────────────────────────────────
    const [kpis] = await sequelize.query(
      `SELECT
        COUNT(*)                                                        as "total",
        COUNT(*) FILTER (WHERE statut = 'CLOTUREE')                    as "cloturees",
        COUNT(*) FILTER (WHERE statut IN ('OUVERTE','EN_COURS')
                         AND date_limite < NOW())                       as "enRetard",
        ROUND(AVG(
          EXTRACT(EPOCH FROM (COALESCE(date_cloture, NOW()) - created_at)) / 86400
        )::numeric, 1)                                                  as "delaiMoyen"
       FROM actions`,
      { type: QueryTypes.SELECT }
    );

    const total    = parseInt(kpis.total)    || 0;
    const clotures = parseInt(kpis.cloturees) || 0;
    const enRetard = parseInt(kpis.enRetard) || 0;
    const onTime   = total - enRetard;
    const tauxCloture = total > 0 ? Math.round((clotures / total) * 100) : 0;

    // ── Liste des actions ─────────────────────────────────────
    const actions = await sequelize.query(
      `SELECT
        act.id,
        act.description,
        act.type,
        act.statut,
        act.date_limite,
        act.created_at,
        u.name                                       as responsable,
        a.type_audit                                 as audit_type,
        COALESCE(e.name, 'N/A')                      as equipement,
        COALESCE(z.name, 'N/A')                      as zone,
        CASE WHEN act.statut IN ('OUVERTE','EN_COURS')
              AND act.date_limite < NOW()
             THEN true ELSE false END                 as overdue
       FROM actions act
       LEFT JOIN users u         ON u.id = act.responsable_id
       LEFT JOIN audits a        ON a.id = act.audit_id
       LEFT JOIN planifications p ON p.id = a.planification_id
       LEFT JOIN equipements e   ON e.id = p.equipement_id
       LEFT JOIN zones z         ON z.id = e.zone_id
       ORDER BY
         CASE act.statut WHEN 'OUVERTE' THEN 1 WHEN 'EN_COURS' THEN 2 ELSE 3 END,
         act.date_limite ASC NULLS LAST`,
      { type: QueryTypes.SELECT }
    );

    const formatDate = (d) => {
      if (!d) return null;
      return new Date(d).toLocaleDateString('fr-FR', {
        day: '2-digit', month: '2-digit', year: 'numeric'
      });
    };

    return res.status(200).json({
      kpis: {
        tauxCloture,
        enRetard,
        onTime,
        delaiMoyen: parseFloat(kpis.delaiMoyen) || 0,
        total,
      },
      actions: actions.map(a => ({
        id:          a.id,
        description: a.description,
        type:        a.type,
        statut:      a.statut,
        responsable: a.responsable || 'N/A',
        auditType:   a.audit_type,
        equipement:  a.equipement,
        zone:        a.zone,
        dateLimite:  formatDate(a.date_limite),
        overdue:     a.overdue,
      })),
    });

  } catch (err) {
    console.error('[actionsController] error:', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

module.exports = { getActionsStats };