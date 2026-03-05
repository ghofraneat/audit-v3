// src/controllers/tracker.controller.js
// Agrège les statistiques de toute l'équipe pour le Manager
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

const getTrackerData = async (req, res) => {
  try {
    const managerId = req.user.id;
    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);

    // ── 1. Auditeurs de l'équipe ─────────────────────────────
    const auditeurs = await sequelize.query(`
      SELECT id, name, role,
        COALESCE(xp, 0)       as xp,
        COALESCE(level, 1)    as level,
        COALESCE(streak, 0)   as streak,
        COALESCE(badges, '[]') as badges
      FROM users
      WHERE role IN ('AUDITEUR','MANAGER') AND is_active = true
      ORDER BY role DESC, name`,
      { type: QueryTypes.SELECT }
    );

    // ── 2. Stats par auditeur ────────────────────────────────
    const auditeurStats = await Promise.all(auditeurs.map(async (u) => {

      // Missions
      const [mStats] = await sequelize.query(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE statut = 'EN_COURS')  as en_cours,
          COUNT(*) FILTER (WHERE statut = 'TERMINE')   as terminees,
          COUNT(*) FILTER (WHERE statut = 'PLANIFIE' AND date_planifiee < NOW()) as en_retard
        FROM planifications
        WHERE auditeur_id = :uid AND statut != 'ANNULE'`,
        { replacements: { uid: u.id }, type: QueryTypes.SELECT }
      );

      // Score moyen des audits
      const [scoreStats] = await sequelize.query(`
        SELECT
          COALESCE(AVG(a.score), 0)::int as score_moyen,
          COALESCE(AVG(
            (SELECT COUNT(*) FILTER (WHERE ra.reponse='CONFORME')::float /
              NULLIF(COUNT(*), 0) * 100
             FROM resultats_audit ra WHERE ra.audit_id = a.id)
          ), 0)::int as taux_conformite,
          -- Score ce mois vs mois précédent
          COALESCE(AVG(a.score) FILTER (
            WHERE a.completed_at >= :firstOfMonth
          ), 0)::int as score_ce_mois,
          COALESCE(AVG(a.score) FILTER (
            WHERE a.completed_at >= :prevMonth AND a.completed_at < :firstOfMonth
          ), 0)::int as score_prev_mois
        FROM audits a
        JOIN planifications p ON p.id = a.planification_id
        WHERE p.auditeur_id = :uid AND a.statut = 'CLOTURE'`,
        {
          replacements: {
            uid: u.id,
            firstOfMonth,
            prevMonth: new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 10),
          },
          type: QueryTypes.SELECT,
        }
      );

      // Actions
      const [actStats] = await sequelize.query(`
        SELECT
          COUNT(*) FILTER (WHERE statut IN ('OUVERTE','EN_COURS')) as ouvertes,
          COUNT(*) FILTER (WHERE statut = 'CLOTUREE')              as cloturees,
          COUNT(*) FILTER (
            WHERE statut IN ('OUVERTE','EN_COURS')
              AND date_limite IS NOT NULL
              AND date_limite::date < NOW()::date
          ) as en_retard
        FROM actions
        WHERE responsable_id = :uid`,
        { replacements: { uid: u.id }, type: QueryTypes.SELECT }
      );

      // SSH
      const [sshStats] = await sequelize.query(`
        SELECT
          COUNT(c.id) FILTER (WHERE c.mode_verification = 'SSH') as criteres_ssh,
          COUNT(ra.id) FILTER (
            WHERE c.mode_verification = 'SSH' AND ra.mode_saisie = 'SSH'
          ) as ssh_executes
        FROM planifications p
        JOIN checklists cl ON cl.id = p.checklist_id
        JOIN criteres c ON c.checklist_id = cl.id
        LEFT JOIN audits a ON a.planification_id = p.id
        LEFT JOIN resultats_audit ra ON ra.critere_id = c.id AND ra.audit_id = a.id
        WHERE p.auditeur_id = :uid`,
        { replacements: { uid: u.id }, type: QueryTypes.SELECT }
      );

      // Tendance score
      const scoreCeMois  = parseInt(scoreStats.score_ce_mois)   || 0;
      const scorePrevMois= parseInt(scoreStats.score_prev_mois) || 0;
      const delta        = scoreCeMois - scorePrevMois;
      const tendance     = delta > 2 ? 'up' : delta < -2 ? 'down' : 'stable';

      return {
        id:              u.id,
        name:            u.name,
        role:            u.role,
        totalMissions:   parseInt(mStats.total) || 0,
        enCours:         parseInt(mStats.en_cours) || 0,
        terminees:       parseInt(mStats.terminees) || 0,
        enRetard:        parseInt(mStats.en_retard) || 0,
        scoreMoyen:      parseInt(scoreStats.score_moyen) || 0,
        tauxConformite:  parseInt(scoreStats.taux_conformite) || 0,
        actionsOuvertes: parseInt(actStats.ouvertes) || 0,
        actionsCloturees:parseInt(actStats.cloturees) || 0,
        actionsEnRetard: parseInt(actStats.en_retard) || 0,
        criteresSsh:     parseInt(sshStats.criteres_ssh) || 0,
        sshExecutes:     parseInt(sshStats.ssh_executes) || 0,
        streak:          parseInt(u.streak) || 0,
        level:           parseInt(u.level) || 1,
        xp:              parseInt(u.xp) || 0,
        badges:          Array.isArray(u.badges) ? u.badges : (u.badges ? JSON.parse(u.badges) : []),
        tendanceScore:   tendance,
        deltaScore:      Math.abs(delta),
      };
    }));

    // ── 3. Actions récentes ─────────────────────────────────
    const actionsRecentes = await sequelize.query(`
      SELECT act.id, act.description, act.type, act.statut,
             act.date_limite, act.created_at,
             u.name as responsable, u.id as responsable_id,
             p.type_audit, COALESCE(z.name,'N/A') as zone,
             COALESCE(e.name,'') as equipement,
             act.date_limite::date < NOW()::date
               AND act.statut IN ('OUVERTE','EN_COURS') as overdue
      FROM actions act
      LEFT JOIN users u ON u.id = act.responsable_id
      LEFT JOIN audits a ON a.id = act.audit_id
      LEFT JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      ORDER BY
        CASE act.statut WHEN 'OUVERTE' THEN 1 WHEN 'EN_COURS' THEN 2 ELSE 3 END,
        overdue DESC,
        act.date_limite ASC NULLS LAST`,
      { type: QueryTypes.SELECT }
    );

    // ── 4. Totaux globaux ───────────────────────────────────
    const [totals] = await sequelize.query(`
      SELECT
        COUNT(*) FILTER (WHERE p.statut = 'EN_COURS')  as en_cours,
        COUNT(*) FILTER (WHERE p.statut = 'TERMINE'
          AND p.date_planifiee >= :firstOfMonth)        as terminees_month,
        COUNT(*)                                        as total_missions
      FROM planifications p
      WHERE p.statut != 'ANNULE'`,
      { replacements: { firstOfMonth }, type: QueryTypes.SELECT }
    );

    const [actionTotals] = await sequelize.query(`
      SELECT
        COUNT(*) FILTER (WHERE statut IN ('OUVERTE','EN_COURS')) as ouvertes,
        COUNT(*) FILTER (
          WHERE statut IN ('OUVERTE','EN_COURS')
            AND date_limite IS NOT NULL
            AND date_limite::date < NOW()::date
        ) as en_retard
      FROM actions`,
      { type: QueryTypes.SELECT }
    );

    const [sshTotals] = await sequelize.query(`
      SELECT
        COUNT(*) FILTER (WHERE c.mode_verification='SSH') as total_ssh,
        COUNT(ra.id) FILTER (WHERE ra.mode_saisie='SSH')  as executes
      FROM criteres c
      LEFT JOIN resultats_audit ra ON ra.critere_id = c.id`,
      { type: QueryTypes.SELECT }
    );

    const scoresMoys = auditeurStats.filter(a => a.scoreMoyen > 0).map(a => a.scoreMoyen);
    const tauxMoyen  = scoresMoys.length > 0
      ? Math.round(scoresMoys.reduce((s, v) => s + v, 0) / scoresMoys.length)
      : 0;

    const [alertes] = await sequelize.query(`
      SELECT COUNT(*) as cnt FROM alertes WHERE is_lu = false`,
      { type: QueryTypes.SELECT }
    );

    return res.status(200).json({
      totalMissions:        parseInt(totals.total_missions) || 0,
      enCours:              parseInt(totals.en_cours) || 0,
      termineesMonth:       parseInt(totals.terminees_month) || 0,
      tauxConformiteMoyen:  tauxMoyen,
      actionsOuvertes:      parseInt(actionTotals.ouvertes) || 0,
      actionsEnRetard:      parseInt(actionTotals.en_retard) || 0,
      criteresSshTotal:     parseInt(sshTotals.total_ssh) || 0,
      sshExecutesTotal:     parseInt(sshTotals.executes) || 0,
      alertesActives:       parseInt(alertes.cnt) || 0,
      auditeurs:            auditeurStats,
      actionsRecentes:      actionsRecentes.map(a => ({
        id:             a.id,
        description:    a.description,
        type:           a.type,
        statut:         a.statut,
        responsable:    a.responsable || 'N/A',
        responsableId:  a.responsable_id || null,
        dateLimite:     a.date_limite ? new Date(a.date_limite).toISOString().slice(0,10) : null,
        createdAt:      a.created_at ? new Date(a.created_at).toISOString().slice(0,10) : null,
        overdue:        !!a.overdue,
        auditType:      a.type_audit || 'N/A',
        zone:           a.zone || 'N/A',
        equipement:     a.equipement || '',
      })),
    });

  } catch (err) {
    console.error('[tracker] getTrackerData:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

module.exports = { getTrackerData };