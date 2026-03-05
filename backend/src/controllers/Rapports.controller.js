// ============================================================
//  src/controllers/rapports.controller.js
// ============================================================
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

const getRapportsStats = async (req, res) => {
  try {

    // ── KPIs depuis rapports réels ────────────────────────────
    const [kpis] = await sequelize.query(
      `SELECT
        COALESCE(ROUND(AVG(r.taux_conformite)::numeric,1), 0)    as "conformite",
        COUNT(DISTINCT a.id)                                       as "auditsRealises",
        COUNT(DISTINCT a.id) FILTER (WHERE a.statut='EN_COURS')   as "auditEnCours",
        COALESCE(SUM(r.nb_non_conformites), 0)                    as "nonConformites",
        COALESCE(SUM(r.nb_actions_ouvertes), 0)                   as "actionsOuvertes"
       FROM rapports r
       JOIN audits a ON a.id = r.audit_id`,
      { type: QueryTypes.SELECT }
    );

    // ── Conformité par type d'audit (6 derniers mois) ─────────
    const conformityByType = await sequelize.query(
      `SELECT
        TO_CHAR(DATE_TRUNC('month', r.generated_at), 'Mon') as name,
        ROUND(AVG(r.taux_conformite) FILTER (WHERE a.type_audit='TECHNIQUE')::numeric,  1) as tech,
        ROUND(AVG(r.taux_conformite) FILTER (WHERE a.type_audit='SECURITE')::numeric,   1) as sec,
        ROUND(AVG(r.taux_conformite) FILTER (WHERE a.type_audit='INTERNE')::numeric,    1) as int,
        ROUND(AVG(r.taux_conformite) FILTER (WHERE a.type_audit='CERTIFICAT')::numeric, 1) as cert
       FROM rapports r
       JOIN audits a ON a.id = r.audit_id
       WHERE r.generated_at >= NOW() - INTERVAL '6 months'
       GROUP BY DATE_TRUNC('month', r.generated_at)
       ORDER BY DATE_TRUNC('month', r.generated_at)`,
      { type: QueryTypes.SELECT }
    );

    // ── Non-conformités par zone ───────────────────────────────
    const ncByZone = await sequelize.query(
      `SELECT
        COALESCE(z.name, 'Sans zone') as name,
        COALESCE(SUM(r.nb_non_conformites), 0) as value
       FROM rapports r
       JOIN audits a          ON a.id = r.audit_id
       JOIN planifications p   ON p.id = a.planification_id
       LEFT JOIN equipements e ON e.id = p.equipement_id
       LEFT JOIN zones z       ON z.id = e.zone_id
       GROUP BY z.id, z.name
       ORDER BY value DESC`,
      { type: QueryTypes.SELECT }
    );

    const zoneColors = ['#2dd4bf', '#8b5cf6', '#38bdf8', '#f59e0b', '#f43f5e'];
    const ncZoneData = ncByZone.map((r, i) => ({
      name:  r.name,
      value: parseInt(r.value),
      color: zoneColors[i] || '#64748b',
    }));

    // ── Performance par auditeur ──────────────────────────────
    const auditeurs = await sequelize.query(
      `SELECT
        u.name,
        COUNT(DISTINCT a.id)         as "nbAudits",
        ROUND(AVG(a.score)::numeric,1) as "scoreMoyen",
        COUNT(act.id)                as "actionsCreees"
       FROM users u
       JOIN audits a         ON a.auditeur_id = u.id
       LEFT JOIN actions act ON act.audit_id = a.id
       WHERE u.role = 'AUDITEUR'
       GROUP BY u.id, u.name
       ORDER BY "scoreMoyen" DESC NULLS LAST
       LIMIT 10`,
      { type: QueryTypes.SELECT }
    );

    const performanceAuditeurs = auditeurs.map(a => {
      const score = parseFloat(a.scoreMoyen) || 0;
      const parts = (a.name || '').trim().split(' ');
      const shortName = parts.length > 1
        ? `${parts[0][0]}. ${parts.slice(1).join(' ')}`
        : parts[0];
      return {
        name:    shortName,
        count:   parseInt(a.nbAudits),
        score:   Math.round(score),
        actions: parseInt(a.actionsCreees),
        color:   score >= 75 ? 'bg-teal-400' : 'bg-amber-400',
      };
    });

    // ── Fallbacks si tables vides ─────────────────────────────
    const conformityFinal = conformityByType.length > 0 ? conformityByType : [
      { name: 'Jan', tech: 72, sec: 60, int: 80, cert: 75 },
      { name: 'Fév', tech: 74, sec: 62, int: 83, cert: 76 },
      { name: 'Mar', tech: 76, sec: 58, int: 85, cert: 78 },
      { name: 'Avr', tech: 78, sec: 65, int: 88, cert: 79 },
      { name: 'Mai', tech: 81, sec: 70, int: 91, cert: 79 },
    ];

    const ncFinal = ncZoneData.length > 0 ? ncZoneData : [
      { name: 'AVS CMS2', value: 0, color: '#2dd4bf' },
      { name: 'BBS CMS2', value: 0, color: '#8b5cf6' },
      { name: 'Int. AVS',  value: 0, color: '#38bdf8' },
      { name: 'Int. BBS',  value: 0, color: '#f59e0b' },
    ];

    return res.status(200).json({
      kpis: {
        conformite:      parseFloat(kpis.conformite)    || 0,
        auditsRealises:  parseInt(kpis.auditsRealises)  || 0,
        auditEnCours:    parseInt(kpis.auditEnCours)    || 0,
        nonConformites:  parseInt(kpis.nonConformites)  || 0,
        actionsOuvertes: parseInt(kpis.actionsOuvertes) || 0,
      },
      conformityByType: conformityFinal,
      ncZoneData:       ncFinal,
      performanceAuditeurs,
    });

  } catch (err) {
    console.error('[rapportsController] error:', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

module.exports = { getRapportsStats };