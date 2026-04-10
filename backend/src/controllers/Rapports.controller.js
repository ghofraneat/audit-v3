// src/controllers/Rapports.controller.js
// Adapté aux VRAIES colonnes de votre base :
// criteres : id, libelle, categorie, ordre  (PAS de poids ni mode_verification)
// resultats_audit : id, audit_id, critere_id, reponse, commentaire, checked_at, photo_urls, gravite, ssh_output
// rapports : id, audit_id, taux_conformite, nb_non_conformites, nb_actions_ouvertes,
//            nb_actions_cloturees, "createdAt", "updatedAt", generated_at, titre,
//            statut_rapport, points_forts, points_amelioration, synthese,
//            recommendations, objectif, scope, methodologie, conclusion
const sequelize      = require('../config/database');
const { QueryTypes } = require('sequelize');

// ════════════════════════════════════════════════════
//  GET /rapports/stats
// ════════════════════════════════════════════════════
const getRapportsStats = async (req, res) => {
  try {
    const userId   = req.user.id;
    const userRole = req.user.role;
    const rf = userRole === 'ADMIN' ? '' : 'AND (p.manager_id = :userId OR a.auditeur_id = :userId)';

    const [kpis] = await sequelize.query(`
      SELECT
        COUNT(DISTINCT a.id) AS total_audits,
        COUNT(DISTINCT a.id) FILTER (WHERE a.statut = 'CLOTURE') AS audits_termines,
        ROUND(AVG(a.score) FILTER (WHERE a.score IS NOT NULL)::numeric, 1) AS score_moyen,
        COUNT(DISTINCT ra.id) FILTER (WHERE ra.reponse = 'NON_CONFORME') AS total_nc,
        COUNT(DISTINCT act.id) FILTER (WHERE act.statut = 'CLOTUREE') AS actions_cloturees,
        COUNT(DISTINCT act.id) FILTER (
          WHERE act.statut NOT IN ('CLOTUREE','IGNOREE') AND NOT COALESCE(act.is_ignored,false)
        ) AS actions_ouvertes
      FROM audits a
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN resultats_audit ra ON ra.audit_id = a.id
      LEFT JOIN actions act ON act.audit_id = a.id
      WHERE 1=1 ${rf}
    `, { replacements: { userId }, type: QueryTypes.SELECT });

    const conformityByType = await sequelize.query(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', p.date_planifiee), 'Mon') AS name,
        ROUND(AVG(a.score) FILTER (WHERE p.type_audit='TECHNIQUE')::numeric,  1) AS tech,
        ROUND(AVG(a.score) FILTER (WHERE p.type_audit='SECURITE')::numeric,   1) AS sec,
        ROUND(AVG(a.score) FILTER (WHERE p.type_audit='INTERNE')::numeric,    1) AS "int",
        ROUND(AVG(a.score) FILTER (WHERE p.type_audit='CERTIFICAT')::numeric, 1) AS cert
      FROM audits a
      JOIN planifications p ON p.id = a.planification_id
      WHERE p.date_planifiee >= NOW() - INTERVAL '6 months' AND a.score IS NOT NULL ${rf}
      GROUP BY DATE_TRUNC('month', p.date_planifiee)
      ORDER BY DATE_TRUNC('month', p.date_planifiee)
    `, { replacements: { userId }, type: QueryTypes.SELECT });

    const ncByZone = await sequelize.query(`
      SELECT COALESCE(z.name,'Sans zone') AS name, COUNT(ra.id) AS value
      FROM resultats_audit ra
      JOIN audits a ON a.id = ra.audit_id
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      WHERE ra.reponse = 'NON_CONFORME' ${rf}
      GROUP BY z.name ORDER BY value DESC LIMIT 8
    `, { replacements: { userId }, type: QueryTypes.SELECT });

    const COLORS = ['#f43f5e','#f59e0b','#a78bfa','#06b6d4','#22c55e','#3b82f6','#ec4899','#84cc16'];

    const topNC = await sequelize.query(`
      SELECT cr.libelle AS name, COUNT(ra.id) AS v
      FROM resultats_audit ra
      JOIN criteres cr ON cr.id = ra.critere_id
      JOIN audits a ON a.id = ra.audit_id
      JOIN planifications p ON p.id = a.planification_id
      WHERE ra.reponse = 'NON_CONFORME' ${rf}
      GROUP BY cr.libelle ORDER BY v DESC LIMIT 5
    `, { replacements: { userId }, type: QueryTypes.SELECT });

    const auditeurs = await sequelize.query(`
      SELECT u.name,
        COUNT(DISTINCT a.id) AS nb_audits,
        ROUND(AVG(a.score)::numeric, 1) AS score_moyen,
        COUNT(act.id) AS actions_creees
      FROM users u
      JOIN audits a ON a.auditeur_id = u.id
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN actions act ON act.audit_id = a.id
      WHERE u.role IN ('AUDITEUR','MANAGER') ${rf}
      GROUP BY u.id, u.name ORDER BY score_moyen DESC NULLS LAST LIMIT 10
    `, { replacements: { userId }, type: QueryTypes.SELECT });

    return res.json({
      kpis: {
        conformite:       parseFloat(kpis.score_moyen)     || 0,
        auditsRealises:   parseInt(kpis.total_audits)      || 0,
        auditEnCours:     0,
        auditsTermines:   parseInt(kpis.audits_termines)   || 0,
        nonConformites:   parseInt(kpis.total_nc)          || 0,
        actionsOuvertes:  parseInt(kpis.actions_ouvertes)  || 0,
        actionsCloturees: parseInt(kpis.actions_cloturees) || 0,
      },
      conformityByType,
      ncZoneData: ncByZone.map((z, i) => ({ name: z.name, value: parseInt(z.value)||0, color: COLORS[i%COLORS.length] })),
      topNC: topNC.map(r => ({ name: r.name, v: parseInt(r.v)||0 })),
      ncEvolution: [],
      performanceAuditeurs: auditeurs.map(a => ({
        name: a.name, count: parseInt(a.nb_audits)||0,
        score: parseFloat(a.score_moyen)||0, actions: parseInt(a.actions_creees)||0,
      })),
    });
  } catch (err) {
    console.error('[getRapportsStats]', err);
    return res.status(500).json({ message: 'Erreur stats.', detail: err.message });
  }
};

// ════════════════════════════════════════════════════
//  GET /rapports/audits-clotures
// ════════════════════════════════════════════════════
const getAuditsClotures = async (req, res) => {
  try {
    const userId   = req.user.id;
    const userRole = req.user.role;
    const rf = userRole === 'ADMIN' ? '' : 'AND (p.manager_id = :userId OR a.auditeur_id = :userId)';

    const audits = await sequelize.query(`
      SELECT
        a.id, COALESCE(a.score,0) AS score,
        a.completed_at, a.statut,
        p.type_audit, p.date_planifiee,
        cl.name AS checklist_name, cl.passing_threshold,
        u_aud.name AS auditeur,
        COALESCE(z.name,'N/A') AS zone,
        COALESCE(e.name,'N/A') AS equipement,
        (SELECT COUNT(*) FROM resultats_audit ra WHERE ra.audit_id=a.id AND ra.reponse='NON_CONFORME') AS nb_nc,
        (SELECT COUNT(*) FROM actions act WHERE act.audit_id=a.id AND NOT COALESCE(act.is_ignored,false)) AS nb_actions,
        EXISTS(SELECT 1 FROM rapports r WHERE r.audit_id=a.id) AS rapport_existe
      FROM audits a
      JOIN planifications p ON p.id = a.planification_id
      JOIN checklists cl ON cl.id = p.checklist_id
      JOIN users u_aud ON u_aud.id = a.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      WHERE a.statut IN ('CLOTURE','EN_COURS','ECHOUE') ${rf}
      ORDER BY COALESCE(a.completed_at, p.date_planifiee) DESC
      LIMIT 200
    `, { replacements: { userId }, type: QueryTypes.SELECT });

    return res.json({ audits });
  } catch (err) {
    console.error('[getAuditsClotures]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ════════════════════════════════════════════════════
//  GET /rapports/list
// ════════════════════════════════════════════════════
const listRapports = async (req, res) => {
  try {
    const userId   = req.user.id;
    const userRole = req.user.role;
    const rf = userRole === 'ADMIN' ? '' : 'AND (p.manager_id = :userId OR a.auditeur_id = :userId)';

    const rapports = await sequelize.query(`
      SELECT
        r.id, r.titre, r.statut_rapport,
        r.taux_conformite, r.nb_non_conformites,
        r.nb_actions_ouvertes, r.nb_actions_cloturees,
        r."createdAt" AS created_at, r."updatedAt" AS updated_at,
        r.generated_at,
        a.id AS audit_id, COALESCE(a.score,0) AS score,
        a.completed_at, a.statut AS audit_statut,
        p.type_audit, p.date_planifiee,
        cl.name AS checklist_name, cl.passing_threshold,
        u_aud.name AS auditeur_name,
        u_mgr.name AS manager,
        COALESCE(z.name,'N/A') AS zone_name,
        COALESCE(e.name,'N/A') AS equipement_name
      FROM rapports r
      JOIN audits a ON a.id = r.audit_id
      JOIN planifications p ON p.id = a.planification_id
      JOIN checklists cl ON cl.id = p.checklist_id
      JOIN users u_aud ON u_aud.id = a.auditeur_id
      LEFT JOIN users u_mgr ON u_mgr.id = p.manager_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      WHERE 1=1 ${rf}
      ORDER BY r."createdAt" DESC
    `, { replacements: { userId }, type: QueryTypes.SELECT });

    return res.json({ rapports });
  } catch (err) {
    console.error('[listRapports]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ════════════════════════════════════════════════════
//  GET /rapports/:id
// ════════════════════════════════════════════════════
const getRapportDetail = async (req, res) => {
  try {
    const { id } = req.params;
    let rapportRow = null;
    let auditId    = id;

    try {
      [rapportRow] = await sequelize.query(`SELECT * FROM rapports WHERE id = :id`, { replacements: { id }, type: QueryTypes.SELECT });
      if (rapportRow) auditId = rapportRow.audit_id;
    } catch {}

    const [audit] = await sequelize.query(`
      SELECT a.id, COALESCE(a.score,0) AS score, a.statut, a.completed_at,
             p.type_audit, p.date_planifiee,
             cl.name AS checklist_name, cl.passing_threshold,
             u_aud.name AS auditeur_name, u_aud.email AS auditeur_email,
             u_mgr.name AS manager,
             COALESCE(z.name,'N/A') AS zone_name,
             COALESCE(e.name,'N/A') AS equipement_name
      FROM audits a
      JOIN planifications p ON p.id = a.planification_id
      JOIN checklists cl ON cl.id = p.checklist_id
      JOIN users u_aud ON u_aud.id = a.auditeur_id
      LEFT JOIN users u_mgr ON u_mgr.id = p.manager_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      WHERE a.id = :auditId
    `, { replacements: { auditId }, type: QueryTypes.SELECT });

    if (!audit) return res.status(404).json({ message: 'Audit introuvable.' });

    const reponses = await sequelize.query(`
      SELECT ra.id, ra.reponse, ra.commentaire, ra.photo_urls, ra.checked_at,
             COALESCE(ra.gravite,'') AS gravite,
             COALESCE(ra.ssh_output,'') AS ssh_output,
             cr.id AS critere_id, cr.libelle,
             COALESCE(cr.categorie,'Général') AS categorie,
             cr.ordre
      FROM resultats_audit ra
      JOIN criteres cr ON cr.id = ra.critere_id
      WHERE ra.audit_id = :auditId
      ORDER BY cr.ordre ASC NULLS LAST, cr.id ASC
    `, { replacements: { auditId }, type: QueryTypes.SELECT });

    const [stats] = await sequelize.query(`
      SELECT
        COUNT(ra.id) AS total_criteres,
        COUNT(CASE WHEN ra.reponse='CONFORME'     THEN 1 END) AS nb_conformes,
        COUNT(CASE WHEN ra.reponse='NON_CONFORME' THEN 1 END) AS nb_non_conformes,
        COUNT(CASE WHEN ra.reponse='NA'           THEN 1 END) AS nb_na,
        ROUND(100.0*COUNT(CASE WHEN ra.reponse='CONFORME' THEN 1 END)
          /NULLIF(COUNT(CASE WHEN ra.reponse!='NA' THEN 1 END),0),1) AS taux_conformite
      FROM resultats_audit ra WHERE ra.audit_id = :auditId
    `, { replacements: { auditId }, type: QueryTypes.SELECT });

    const statsCategorie = await sequelize.query(`
      SELECT COALESCE(cr.categorie,'Général') AS categorie,
        COUNT(ra.id) AS total,
        COUNT(CASE WHEN ra.reponse='CONFORME'     THEN 1 END) AS conformes,
        COUNT(CASE WHEN ra.reponse='NON_CONFORME' THEN 1 END) AS non_conformes,
        COUNT(CASE WHEN ra.reponse='NA'           THEN 1 END) AS na,
        ROUND(100.0*COUNT(CASE WHEN ra.reponse='CONFORME' THEN 1 END)
          /NULLIF(COUNT(CASE WHEN ra.reponse!='NA' THEN 1 END),0),1) AS taux_conformite
      FROM resultats_audit ra
      JOIN criteres cr ON cr.id = ra.critere_id
      WHERE ra.audit_id = :auditId
      GROUP BY cr.categorie ORDER BY taux_conformite ASC NULLS LAST
    `, { replacements: { auditId }, type: QueryTypes.SELECT });

    const actions = await sequelize.query(`
      SELECT act.id, act.description, act.type, act.statut,
             act.date_limite, act.commentaire,
             COALESCE(act.is_ignored,false) AS is_ignored,
             act.created_at, act.date_cloture,
             u.name AS responsable_name
      FROM actions act
      LEFT JOIN users u ON u.id = act.responsable_id
      WHERE act.audit_id = :auditId AND NOT COALESCE(act.is_ignored,false)
      ORDER BY act.created_at ASC
    `, { replacements: { auditId }, type: QueryTypes.SELECT });

    const nonConformites = reponses.filter(r => r.reponse === 'NON_CONFORME').map((r, i) => ({
      id: r.id, reference: `NC-${String(i+1).padStart(3,'0')}`,
      description: r.libelle, categorie: r.categorie,
      commentaire: r.commentaire, photos_urls: r.photo_urls || [],
      resultat_statut: 'NON_CONFORME', valeur_mesuree: r.ssh_output||null,
      gravite: r.gravite || 'MINEUR',
    }));

    const observations = reponses.filter(r => r.reponse === 'NA' && r.commentaire).map((r, i) => ({
      id: r.id, reference: `OBS-${String(i+1).padStart(3,'0')}`,
      description: r.libelle, categorie: r.categorie,
      commentaire: r.commentaire, resultat_statut: 'NA',
    }));

    const taux    = parseFloat(stats.taux_conformite) || 0;
    const rapport = rapportRow ? {
      ...rapportRow,
      audit_id: parseInt(auditId), type_audit: audit.type_audit,
      auditeur_name: audit.auditeur_name, zone_name: audit.zone_name,
      equipement_name: audit.equipement_name, date_planifiee: audit.date_planifiee,
      date_cloture: audit.completed_at, score: audit.score,
      audit_statut: audit.statut, checklist_name: audit.checklist_name,
      passing_threshold: audit.passing_threshold, manager: audit.manager,
      total_checks: parseInt(stats.total_criteres)||0, checks_ok: parseInt(stats.nb_conformes)||0,
      checks_nok: parseInt(stats.nb_non_conformes)||0,
      nb_actions_ouvertes: actions.filter(a=>a.statut!=='CLOTUREE').length,
      nb_actions_cloturees: actions.filter(a=>a.statut==='CLOTUREE').length,
      statut_rapport: rapportRow.statut_rapport || 'GENERE',
    } : {
      id: parseInt(id), audit_id: parseInt(auditId),
      titre: `Rapport ${audit.type_audit} — ${audit.zone_name} — ${new Date(audit.date_planifiee).toLocaleDateString('fr-FR')}`,
      statut_rapport: 'BROUILLON', taux_conformite: taux,
      nb_non_conformites: parseInt(stats.nb_non_conformes)||0,
      auditeur_name: audit.auditeur_name, zone_name: audit.zone_name,
      equipement_name: audit.equipement_name, type_audit: audit.type_audit,
      date_planifiee: audit.date_planifiee, date_cloture: audit.completed_at,
      score: audit.score, audit_statut: audit.statut,
      checklist_name: audit.checklist_name, passing_threshold: audit.passing_threshold,
      manager: audit.manager,
      total_checks: parseInt(stats.total_criteres)||0, checks_ok: parseInt(stats.nb_conformes)||0,
      checks_nok: parseInt(stats.nb_non_conformes)||0,
      nb_actions_ouvertes: actions.filter(a=>a.statut!=='CLOTUREE').length,
      nb_actions_cloturees: actions.filter(a=>a.statut==='CLOTUREE').length,
    };

    return res.json({
      rapport, nonConformites, observations, actions,
      byCategorie: statsCategorie.map(c => ({
        categorie: c.categorie, total: parseInt(c.total)||0,
        conformes: parseInt(c.conformes)||0, non_conformes: parseInt(c.non_conformes)||0,
      })),
      ncByGravite: [
        { gravite:'MAJEUR',      count: nonConformites.filter(n=>n.gravite==='MAJEUR').length },
        { gravite:'MINEUR',      count: nonConformites.filter(n=>n.gravite!=='MAJEUR'&&n.gravite!=='OBSERVATION').length },
        { gravite:'OBSERVATION', count: nonConformites.filter(n=>n.gravite==='OBSERVATION').length },
      ],
    });
  } catch (err) {
    console.error('[getRapportDetail]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ════════════════════════════════════════════════════
//  POST /rapports/generate/:auditId
// ════════════════════════════════════════════════════
const generateRapport = async (req, res) => {
  try {
    const { auditId } = req.params;
    const managerId   = req.user.id;

    const [audit] = await sequelize.query(`
      SELECT a.id, COALESCE(a.score,0) AS score, a.statut,
             p.type_audit, p.date_planifiee, cl.passing_threshold,
             u.name AS auditeur,
             COALESCE(z.name,'N/A') AS zone, COALESCE(e.name,'N/A') AS equipement
      FROM audits a
      JOIN planifications p ON p.id = a.planification_id
      JOIN checklists cl ON cl.id = p.checklist_id
      JOIN users u ON u.id = a.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      WHERE a.id = :auditId
    `, { replacements: { auditId }, type: QueryTypes.SELECT });

    if (!audit) return res.status(404).json({ message: 'Audit introuvable.' });

    const [stats] = await sequelize.query(`
      SELECT
        COUNT(ra.id) AS total,
        COUNT(CASE WHEN ra.reponse='CONFORME'     THEN 1 END) AS conformes,
        COUNT(CASE WHEN ra.reponse='NON_CONFORME' THEN 1 END) AS non_conformes,
        ROUND(100.0*COUNT(CASE WHEN ra.reponse='CONFORME' THEN 1 END)
          /NULLIF(COUNT(CASE WHEN ra.reponse!='NA' THEN 1 END),0),1) AS taux_conformite
      FROM resultats_audit ra WHERE ra.audit_id = :auditId
    `, { replacements: { auditId }, type: QueryTypes.SELECT });

    const [actStats] = await sequelize.query(`
      SELECT
        COUNT(CASE WHEN statut='CLOTUREE' THEN 1 END) AS cloturees,
        COUNT(CASE WHEN statut!='CLOTUREE' AND NOT COALESCE(is_ignored,false) THEN 1 END) AS ouvertes
      FROM actions WHERE audit_id = :auditId
    `, { replacements: { auditId }, type: QueryTypes.SELECT });

    const nc       = parseInt(stats.non_conformes)||0;
    const conf     = parseInt(stats.conformes)||0;
    const total    = parseInt(stats.total)||0;
    const taux     = parseFloat(stats.taux_conformite)||parseFloat(audit.score)||0;
    const ouvertes = parseInt(actStats.ouvertes)||0;
    const clot     = parseInt(actStats.cloturees)||0;
    const dateStr  = new Date(audit.date_planifiee).toLocaleDateString('fr-FR');

    const titre    = `Rapport ${audit.type_audit} — ${audit.equipement} — ${dateStr}`;
    const synthese = `Audit ${audit.type_audit} réalisé le ${dateStr} sur ${audit.equipement} (${audit.zone}) par ${audit.auditeur}. Score : ${taux}% — ${total} critères évalués, ${nc} NC relevée(s).`;
    const pf       = taux >= 80 ? `Taux de conformité élevé (${taux}%). ${conf} critères conformes.` : `${conf} critères conformes sur ${total} évalués.`;
    const pa       = nc > 0 ? `${nc} NC détectée(s). Actions correctives requises.` : 'Aucune NC. Maintenir la vigilance.';
    const rec      = nc >= 5 ? `Priorité HAUTE : ${nc} NC. Réunion sous 15 jours.` : nc >= 1 ? `Traiter les ${nc} NC sous 30 jours.` : 'Audit conforme.';
    const concl    = nc === 0 ? `Système conforme (${taux}%). Aucune action requise.` : `Score ${taux}%. ${nc} NC à corriger avant prochain audit.`;

    const [existing] = await sequelize.query(`SELECT id FROM rapports WHERE audit_id = :auditId`, { replacements: { auditId }, type: QueryTypes.SELECT });

    let rapportId;
    if (existing) {
      rapportId = existing.id;
      await sequelize.query(`
        UPDATE rapports SET titre=:titre, taux_conformite=:taux,
          nb_non_conformites=:nc, nb_actions_ouvertes=:ouvertes, nb_actions_cloturees=:clot,
          statut_rapport='GENERE', synthese=:synthese, points_forts=:pf,
          points_amelioration=:pa, recommendations_ia=:rec, conclusion=:concl,
          generated_at=NOW(), "updatedAt"=NOW()
        WHERE id=:id
      `, { replacements: { id:rapportId, titre, taux, nc, ouvertes, clot, synthese, pf, pa, rec, concl }, type: QueryTypes.UPDATE });
    } else {
      const result = await sequelize.query(`
        INSERT INTO rapports
          (audit_id, titre, taux_conformite, nb_non_conformites,
           nb_actions_ouvertes, nb_actions_cloturees, statut_rapport,
           synthese, points_forts, points_amelioration, recommendations_ia,
           conclusion, generated_at, "createdAt", "updatedAt")
        VALUES
          (:auditId, :titre, :taux, :nc, :ouvertes, :clot, 'GENERE',
           :synthese, :pf, :pa, :rec, :concl, NOW(), NOW(), NOW())
        RETURNING id
      `, { replacements: { auditId, titre, taux, nc, ouvertes, clot, synthese, pf, pa, rec, concl }, type: QueryTypes.INSERT });
      rapportId = result[0]?.[0]?.id ?? result[0]?.id ?? result[0];
    }

    return res.status(200).json({ message: 'Rapport généré.', rapportId: rapportId||auditId, auditId: parseInt(auditId) });
  } catch (err) {
    console.error('[generateRapport]', err);
    return res.status(500).json({ message: 'Erreur génération.', detail: err.message });
  }
};

// ════════════════════════════════════════════════════
//  PUT /rapports/:id
// ════════════════════════════════════════════════════
const updateRapport = async (req, res) => {
  try {
    const { id } = req.params;
    const allowed = ['titre','statut_rapport','synthese','points_forts','points_amelioration', 'recommendations_ia','objectif','scope','methodologie','conclusion'];
    const fields  = Object.entries(req.body).filter(([k]) => allowed.includes(k));
    if (!fields.length) return res.json({ message: 'Rien à mettre à jour.' });
    const sets = fields.map(([k]) => `"${k}" = :${k}`).join(', ');
    await sequelize.query(
      `UPDATE rapports SET ${sets}, "updatedAt"=NOW() WHERE id=:id`,
      { replacements: { ...Object.fromEntries(fields), id }, type: QueryTypes.UPDATE }
    );
    return res.json({ message: 'Rapport mis à jour.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// ════════════════════════════════════════════════════
//  PUT /rapports/:rapportId/nc/:ncId/gravite
// ════════════════════════════════════════════════════
const updateNCGravite = async (req, res) => {
  try {
    const { ncId } = req.params;
    const { gravite } = req.body;
    await sequelize.query(`ALTER TABLE resultats_audit ADD COLUMN IF NOT EXISTS gravite VARCHAR(20)`).catch(()=>{});
    await sequelize.query(`UPDATE resultats_audit SET gravite=:gravite WHERE id=:ncId`, { replacements: { gravite, ncId }, type: QueryTypes.UPDATE });
    return res.json({ message: 'Gravité mise à jour.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// ════════════════════════════════════════════════════
//  GET /rapports/:id/pdf
// ════════════════════════════════════════════════════
const exportRapportPDF = async (req, res) => {
  try {
    const { id } = req.params;
    let auditId = id;
    try {
      const [rap] = await sequelize.query(`SELECT audit_id FROM rapports WHERE id=:id`, { replacements: {id}, type: QueryTypes.SELECT });
      if (rap) auditId = rap.audit_id;
    } catch {}

    const mockRes = { _d:null, _s:200, status(s){this._s=s;return this;}, json(d){this._d=d;return this;} };
    await getRapportDetail({ params:{id:auditId}, user:req.user }, mockRes);
    if (!mockRes._d) return res.status(404).json({ message:'Données introuvables.' });

    const { rapport, nonConformites, observations, actions, byCategorie } = mockRes._d;
    const score = parseFloat(rapport.score||rapport.taux_conformite)||0;
    const seuil = parseFloat(rapport.passing_threshold)||70;
    const ok    = score >= seuil;
    const sc    = ok ? '#10b981' : score >= seuil*0.8 ? '#f59e0b' : '#ef4444';
    const fd    = d => d ? new Date(d).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}) : '—';
    const ncMaj = nonConformites.filter(n=>n.gravite==='MAJEUR');
    const ncMin = nonConformites.filter(n=>n.gravite!=='MAJEUR'&&n.gravite!=='OBSERVATION');
    const ncObs = nonConformites.filter(n=>n.gravite==='OBSERVATION');
    const aOp   = actions.filter(a=>a.statut!=='CLOTUREE');
    const aCl   = actions.filter(a=>a.statut==='CLOTUREE');

    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<title>${rapport.titre||'Rapport'}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Inter',sans-serif;color:#1e293b;background:#f8fafc;font-size:13px;line-height:1.6}
@media print{body{background:white;font-size:11px}.noprint{display:none!important}.pb{page-break-before:always}}
.w{max-width:960px;margin:0 auto;padding:24px}
.hdr{background:linear-gradient(135deg,#1e293b,#334155);color:white;padding:32px;border-radius:14px;margin-bottom:16px}
.hdr h1{font-size:21px;font-weight:700;margin:8px 0}
.hgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px}
.hm{background:rgba(255,255,255,.09);border-radius:8px;padding:9px 12px}
.hml{font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:rgba(255,255,255,.5);margin-bottom:2px}
.hmv{font-size:12px;font-weight:600}
.bst{padding:4px 12px;border-radius:999px;font-size:11px;font-weight:600;background:${ok?'rgba(16,185,129,.2)':'rgba(239,68,68,.2)'};color:${ok?'#34d399':'#f87171'};border:1px solid ${ok?'rgba(16,185,129,.4)':'rgba(239,68,68,.4)'};display:inline-block}
.krow{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:16px 0}
.kc{background:white;border-radius:12px;padding:16px;box-shadow:0 1px 3px rgba(0,0,0,.07)}
.kv{font-size:26px;font-weight:700;line-height:1;margin-bottom:4px}
.kl{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#64748b}
.bbar{height:5px;background:#f1f5f9;border-radius:3px;margin-top:8px;overflow:hidden}
.bbf{height:100%;border-radius:3px}
.card{background:white;border-radius:12px;padding:18px;box-shadow:0 1px 3px rgba(0,0,0,.07);margin-bottom:12px}
.ct{font-size:14px;font-weight:600;margin-bottom:10px;display:flex;align-items:center;gap:6px}
.ct::before{content:'';width:3px;height:14px;border-radius:2px;background:#6366f1;display:block}
table{width:100%;border-collapse:collapse}
th{background:#f8fafc;font-size:9px;font-weight:700;text-transform:uppercase;color:#64748b;padding:8px 10px;text-align:left;border-bottom:1px solid #e2e8f0}
td{padding:8px 10px;border-bottom:1px solid #f1f5f9;font-size:12px;vertical-align:middle}tr:last-child td{border-bottom:none}
.b{display:inline-flex;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:600}
.ok{background:#d1fae5;color:#065f46}.ko{background:#fee2e2;color:#991b1b}.na{background:#f1f5f9;color:#475569}
.maj{background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5}.min{background:#fef3c7;color:#92400e;border:1px solid #fcd34d}.obs{background:#e0f2fe;color:#075985;border:1px solid #7dd3fc}
.nc{border:1px solid #f1f5f9;border-radius:8px;padding:11px;margin-bottom:7px}
.nc.maj{border-left:4px solid #ef4444}.nc.min{border-left:4px solid #f59e0b}.nc.obs{border-left:4px solid #3b82f6}
.nc-h{display:flex;align-items:flex-start;gap:7px;flex-wrap:wrap}
.nc-l{font-weight:500;flex:1;font-size:13px}.nc-c{font-size:11px;color:#64748b;font-style:italic;margin-top:3px;padding-left:3px;border-left:2px solid #e2e8f0}
.stitle{font-size:15px;font-weight:700;margin:20px 0 10px;padding-bottom:5px;border-bottom:2px solid #f1f5f9}
.mbar{display:flex;height:5px;border-radius:3px;overflow:hidden;background:#f1f5f9;margin-top:5px}
.footer{text-align:center;color:#94a3b8;font-size:11px;margin-top:24px;padding:16px;border-top:1px solid #f1f5f9}
.pbtn{position:fixed;bottom:20px;right:20px;background:#6366f1;color:white;border:none;padding:11px 18px;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 4px 12px rgba(99,102,241,.4)}
</style></head><body><div class="w">

<div class="hdr">
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
    <div style="font-size:17px;font-weight:700">AUDIT<span style="color:#6366f1">PRO</span>360</div>
    <div class="bst">${ok?'✓ CONFORME':'✗ NON CONFORME'}</div>
  </div>
  <h1>${rapport.titre||'Rapport d\'audit'}</h1>
  <div class="hgrid">
    <div class="hm"><div class="hml">Date d'audit</div><div class="hmv">${fd(rapport.date_planifiee)}</div></div>
    <div class="hm"><div class="hml">Type</div><div class="hmv">${rapport.type_audit||'—'}</div></div>
    <div class="hm"><div class="hml">Zone / Équipement</div><div class="hmv">${rapport.zone_name} — ${rapport.equipement_name}</div></div>
    <div class="hm"><div class="hml">Auditeur</div><div class="hmv">${rapport.auditeur_name}</div></div>
  </div>
</div>

<div class="krow">
  <div class="kc"><div class="kv" style="color:${sc}">${score}%</div><div class="kl">Score global</div>
    <div class="bbar"><div class="bbf" style="width:${score}%;background:${sc}"></div></div>
    <div style="font-size:10px;color:#94a3b8;margin-top:4px">Seuil : ${seuil}%</div>
  </div>
  <div class="kc"><div class="kv" style="color:#10b981">${rapport.checks_ok||0}</div><div class="kl">Conformes</div>
    <div class="bbar"><div class="bbf" style="width:${rapport.taux_conformite||0}%;background:#10b981"></div></div>
  </div>
  <div class="kc"><div class="kv" style="color:#ef4444">${nonConformites.length}</div><div class="kl">Non-conformités</div>
    <div style="display:flex;gap:5px;margin-top:8px;flex-wrap:wrap">
      ${ncMaj.length?`<span class="b maj">${ncMaj.length} maj.</span>`:''}
      ${ncMin.length?`<span class="b min">${ncMin.length} min.</span>`:''}
      ${ncObs.length?`<span class="b obs">${ncObs.length} obs.</span>`:''}
    </div>
  </div>
  <div class="kc"><div class="kv" style="color:#f59e0b">${aOp.length}</div><div class="kl">Actions ouvertes</div>
    <div style="font-size:10px;color:#10b981;margin-top:8px">✓ ${aCl.length} clôturée(s)</div>
  </div>
</div>

${rapport.synthese?`<div class="card"><div class="ct">Synthèse exécutive</div>
  <p style="color:#475569;line-height:1.8">${rapport.synthese}</p>
  ${rapport.points_forts?`<div style="margin-top:10px;padding:9px 12px;background:#f0fdf4;border-radius:8px;border-left:3px solid #10b981"><strong style="color:#065f46;font-size:10px">✅ POINTS FORTS</strong><p style="font-size:12px;color:#15803d;margin-top:3px">${rapport.points_forts}</p></div>`:''}
  ${rapport.points_amelioration?`<div style="margin-top:7px;padding:9px 12px;background:#fffbeb;border-radius:8px;border-left:3px solid #f59e0b"><strong style="color:#92400e;font-size:10px">⚠ POINTS D'AMÉLIORATION</strong><p style="font-size:12px;color:#b45309;margin-top:3px">${rapport.points_amelioration}</p></div>`:''}
</div>`:''}

<div class="stitle">Résultats par catégorie</div>
<div class="card">
  <table><thead><tr><th>Catégorie</th><th>Conformes</th><th>Non conformes</th><th>N/A</th><th>Taux</th><th>Progression</th></tr></thead>
  <tbody>${byCategorie.map(cat=>{
    const na   = cat.total-cat.conformes-cat.non_conformes;
    const eval_  = cat.total-na;
    const taux_ = eval_>0?Math.round((cat.conformes/eval_)*100):0;
    const col_  = taux_>=seuil?'#10b981':taux_>=seuil*.8?'#f59e0b':'#ef4444';
    return `<tr><td><strong>${cat.categorie}</strong></td>
      <td><span class="b ok">${cat.conformes}</span></td>
      <td><span class="b ko">${cat.non_conformes}</span></td>
      <td><span class="b na">${na<0?0:na}</span></td>
      <td style="font-weight:700;color:${col_}">${taux_}%</td>
      <td style="min-width:80px"><div class="mbar"><div style="width:${taux_}%;background:${col_}"></div></div></td>
    </tr>`;
  }).join('')}</tbody></table>
</div>

${nonConformites.length?`
<div class="stitle pb">Non-conformités (${nonConformites.length})</div>
<div class="card">${[...ncMaj,...ncMin,...ncObs].map(nc=>`
<div class="nc ${nc.gravite==='MAJEUR'?'maj':nc.gravite==='OBSERVATION'?'obs':'min'}">
  <div class="nc-h">
    <span class="b ${nc.gravite==='MAJEUR'?'maj':nc.gravite==='OBSERVATION'?'obs':'min'}">${nc.gravite||'MINEUR'}</span>
    <span style="font-size:10px;font-family:monospace;color:#94a3b8">${nc.reference}</span>
    <span class="nc-l">${nc.description}</span>
    ${nc.categorie?`<span class="b na" style="font-size:9px">${nc.categorie}</span>`:''}
  </div>
  ${nc.commentaire?`<div class="nc-c">${nc.commentaire}</div>`:''}
</div>`).join('')}</div>`:''}

${actions.length?`
<div class="stitle">Plan d'actions (${actions.length})</div>
<div class="card"><table>
  <thead><tr><th>Action</th><th>Type</th><th>Responsable</th><th>Échéance</th><th>Statut</th></tr></thead>
  <tbody>${actions.map(a=>{
    const sc2=a.statut==='CLOTUREE'?'#10b981':a.statut==='EN_COURS'?'#f59e0b':'#3b82f6';
    return `<tr>
      <td style="max-width:250px">${a.description}</td>
      <td><span class="b ${a.type==='CORRECTIVE'?'ko':'na'}" style="font-size:9px">${a.type||'—'}</span></td>
      <td style="font-size:11px">${a.responsable_name||'—'}</td>
      <td style="font-size:11px;color:#64748b">${a.date_limite?new Date(a.date_limite).toLocaleDateString('fr-FR'):'—'}</td>
      <td><span style="font-size:10px;font-weight:700;color:${sc2}">${a.statut}</span></td>
    </tr>`;
  }).join('')}</tbody>
</table></div>`:''}

${rapport.conclusion?`<div class="stitle">Conclusion</div><div class="card"><p style="color:#475569;line-height:1.8">${rapport.conclusion}</p></div>`:''}

<div class="footer"><strong>AuditPRO360</strong> — Rapport généré le ${fd(new Date().toISOString())}<br>
Auditeur : ${rapport.auditeur_name} · Manager : ${rapport.manager||'—'}</div>
<button class="pbtn noprint" onclick="window.print()">🖨 Imprimer / PDF</button>
</div></body></html>`;

    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.setHeader('Content-Disposition',`inline; filename="rapport-audit-${auditId}.html"`);
    return res.send(html);
  } catch (err) {
    console.error('[exportRapportPDF]', err);
    return res.status(500).json({ message:'Erreur export.', detail:err.message });
  }
};

// ════════════════════════════════════════════════════
//  GET /rapports/compare?audit1=X&audit2=Y&format=html
// ════════════════════════════════════════════════════
const compareAudits = async (req, res) => {
  try {
    const { audit1, audit2, format } = req.query;
    if (!audit1||!audit2) return res.status(400).json({ message:'audit1 et audit2 requis.' });

    const getD = async (auditId) => {
      const [info] = await sequelize.query(`
        SELECT a.id, COALESCE(a.score,0) AS score, a.completed_at,
               p.type_audit, p.date_planifiee, cl.passing_threshold,
               u.name AS auditeur, COALESCE(z.name,'N/A') AS zone, COALESCE(e.name,'N/A') AS equipement
        FROM audits a
        JOIN planifications p ON p.id=a.planification_id
        JOIN checklists cl ON cl.id=p.checklist_id
        JOIN users u ON u.id=a.auditeur_id
        LEFT JOIN equipements e ON e.id=p.equipement_id
        LEFT JOIN zones z ON z.id=e.zone_id
        WHERE a.id=:auditId
      `, { replacements:{auditId}, type:QueryTypes.SELECT });

      const reponses = await sequelize.query(`
        SELECT ra.reponse, cr.id AS critere_id, cr.libelle, COALESCE(cr.categorie,'Général') AS categorie
        FROM resultats_audit ra JOIN criteres cr ON cr.id=ra.critere_id WHERE ra.audit_id=:auditId
      `, { replacements:{auditId}, type:QueryTypes.SELECT });

      const statsC = await sequelize.query(`
        SELECT COALESCE(cr.categorie,'Général') AS categorie,
          ROUND(100.0*COUNT(CASE WHEN ra.reponse='CONFORME' THEN 1 END)
            /NULLIF(COUNT(CASE WHEN ra.reponse!='NA' THEN 1 END),0),1) AS taux
        FROM resultats_audit ra JOIN criteres cr ON cr.id=ra.critere_id
        WHERE ra.audit_id=:auditId GROUP BY cr.categorie
      `, { replacements:{auditId}, type:QueryTypes.SELECT });

      return { info, reponses, statsC };
    };

    const [d1,d2] = await Promise.all([getD(audit1),getD(audit2)]);
    if (!d1.info||!d2.info) return res.status(404).json({ message:'Audit introuvable.' });

    const map1={};
    d1.reponses.forEach(r=>{ map1[r.critere_id]=r; });
    const comp = d2.reponses.map(r2=>({
      ...r2, valeur_precedent:map1[r2.critere_id]?.reponse||null,
      evolution:!map1[r2.critere_id]?'nouveau':map1[r2.critere_id].reponse===r2.reponse?'stable':r2.reponse==='CONFORME'?'ameliore':'degrade',
    }));

    const s1=parseFloat(d1.info.score)||0, s2=parseFloat(d2.info.score)||0;
    const delta=parseFloat((s2-s1).toFixed(1));
    const seuil=parseFloat(d1.info.passing_threshold)||70;
    const nbAm=comp.filter(c=>c.evolution==='ameliore').length;
    const nbDg=comp.filter(c=>c.evolution==='degrade').length;

    if (format!=='html') return res.json({ audit1:d1.info, audit2:d2.info, delta_score:delta, ameliores:nbAm, degrades:nbDg, comparaison:comp });

    const fd=d=>d?new Date(d).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'}):'—';
    const dc=delta>0?'#10b981':delta<0?'#ef4444':'#64748b';

    const html=`<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Comparaison</title>
<style>@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Inter',sans-serif;color:#1e293b;background:#f8fafc;font-size:13px}
@media print{body{background:white}.noprint{display:none!important}}
.w{max-width:980px;margin:0 auto;padding:24px}
.hdr{background:linear-gradient(135deg,#1e293b,#312e81);color:white;padding:30px;border-radius:14px;margin-bottom:16px}
.hdr h1{font-size:21px;font-weight:700;margin-top:8px}
.cmp{display:grid;grid-template-columns:1fr auto 1fr;gap:12px;margin-bottom:16px}
.ac{background:white;border-radius:12px;padding:18px;box-shadow:0 1px 3px rgba(0,0,0,.07)}
.ac1{border-top:4px solid #6366f1}.ac2{border-top:4px solid ${s2>=seuil?'#10b981':'#ef4444'}}
.al{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:#94a3b8;margin-bottom:5px}
.asc{font-size:34px;font-weight:700;line-height:1;margin:10px 0 4px}
.abar{height:5px;background:#f1f5f9;border-radius:3px;overflow:hidden;margin-top:7px}
.abf{height:100%;border-radius:3px}
.vs{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;padding:0 6px}
.vsbdg{width:38px;height:38px;border-radius:50%;background:#f1f5f9;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#64748b}
.db{padding:7px 12px;border-radius:10px;font-size:17px;font-weight:700;background:${delta>0?'#d1fae5':delta<0?'#fee2e2':'#f1f5f9'};color:${dc};text-align:center}
.krow{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px}
.kc{background:white;border-radius:10px;padding:14px;box-shadow:0 1px 3px rgba(0,0,0,.07);text-align:center}
.kv{font-size:24px;font-weight:700}.kl{font-size:9px;font-weight:700;text-transform:uppercase;color:#64748b;margin-top:3px}
.card{background:white;border-radius:12px;padding:18px;box-shadow:0 1px 3px rgba(0,0,0,.07);margin-bottom:12px}
table{width:100%;border-collapse:collapse}
th{background:#f8fafc;font-size:9px;font-weight:700;text-transform:uppercase;color:#64748b;padding:7px 9px;text-align:left;border-bottom:1px solid #e2e8f0}
td{padding:8px 9px;border-bottom:1px solid #f1f5f9;font-size:12px;vertical-align:middle}tr:last-child td{border-bottom:none}
.b{display:inline-flex;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:600}
.ok{background:#d1fae5;color:#065f46}.ko{background:#fee2e2;color:#991b1b}.na{background:#f1f5f9;color:#475569}
.up{background:#d1fae5;color:#065f46}.dn{background:#fee2e2;color:#991b1b}.st{background:#f1f5f9;color:#475569}.nw{background:#ede9fe;color:#5b21b6}
.stitle{font-size:15px;font-weight:700;margin:18px 0 10px;padding-bottom:5px;border-bottom:2px solid #f1f5f9}
.footer{text-align:center;color:#94a3b8;font-size:11px;margin-top:22px;padding:14px;border-top:1px solid #f1f5f9}
.pbtn{position:fixed;bottom:20px;right:20px;background:#6366f1;color:white;border:none;padding:11px 18px;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer}
</style></head><body><div class="w">
<div class="hdr">
  <div style="font-size:16px;font-weight:700">AUDIT<span style="color:#6366f1">PRO</span>360 — Rapport Comparatif</div>
  <h1>Comparaison — ${d1.info.zone}</h1>
  <p style="color:rgba(255,255,255,.65);margin-top:4px">${d1.info.type_audit} · ${d1.info.equipement}</p>
</div>
<div class="cmp">
  <div class="ac ac1">
    <div class="al">Audit précédent</div>
    <div style="font-size:14px;font-weight:600">${fd(d1.info.date_planifiee)}</div>
    <div style="font-size:11px;color:#64748b">Auditeur : ${d1.info.auditeur}</div>
    <div class="asc" style="color:${s1>=seuil?'#10b981':'#ef4444'}">${s1}%</div>
    <div style="font-size:11px;color:${s1>=seuil?'#10b981':'#ef4444'}">${s1>=seuil?'✓ Conforme':'✗ Non conforme'}</div>
    <div class="abar"><div class="abf" style="width:${s1}%;background:${s1>=seuil?'#10b981':'#ef4444'}"></div></div>
  </div>
  <div class="vs">
    <div class="vsbdg">VS</div>
    <div class="db">${delta>0?'+':''}${delta}%</div>
    <div style="font-size:10px;color:#94a3b8;text-align:center">${delta>0?'▲ Progression':delta<0?'▼ Régression':'= Stable'}</div>
  </div>
  <div class="ac ac2">
    <div class="al">Audit récent</div>
    <div style="font-size:14px;font-weight:600">${fd(d2.info.date_planifiee)}</div>
    <div style="font-size:11px;color:#64748b">Auditeur : ${d2.info.auditeur}</div>
    <div class="asc" style="color:${s2>=seuil?'#10b981':'#ef4444'}">${s2}%</div>
    <div style="font-size:11px;color:${s2>=seuil?'#10b981':'#ef4444'}">${s2>=seuil?'✓ Conforme':'✗ Non conforme'}</div>
    <div class="abar"><div class="abf" style="width:${s2}%;background:${s2>=seuil?'#10b981':'#ef4444'}"></div></div>
  </div>
</div>
<div class="krow">
  <div class="kc"><div class="kv" style="color:#10b981">${nbAm}</div><div class="kl">Améliorés</div></div>
  <div class="kc"><div class="kv" style="color:#ef4444">${nbDg}</div><div class="kl">Dégradés</div></div>
  <div class="kc"><div class="kv" style="color:#64748b">${comp.filter(c=>c.evolution==='stable').length}</div><div class="kl">Stables</div></div>
  <div class="kc"><div class="kv" style="color:#6366f1">${s1>0?Math.round(((s2-s1)/s1)*100):0}%</div><div class="kl">Évolution relative</div></div>
</div>
<div class="stitle">Par catégorie</div>
<div class="card"><table><thead><tr><th>Catégorie</th><th>Taux audit 1</th><th>Taux audit 2</th><th>Évolution</th></tr></thead>
<tbody>${d1.statsC.map(cat=>{
  const c2=d2.statsC.find(c=>c.categorie===cat.categorie)||{};
  const t1=parseFloat(cat.taux)||0, t2=parseFloat(c2.taux)||0;
  const dl=parseFloat((t2-t1).toFixed(1));
  return `<tr><td><strong>${cat.categorie}</strong></td>
    <td style="color:${t1>=seuil?'#10b981':'#ef4444'};font-weight:600">${t1}%</td>
    <td style="color:${t2>=seuil?'#10b981':'#ef4444'};font-weight:600">${t2}%</td>
    <td><span class="b ${dl>0?'up':dl<0?'dn':'st'}">${dl>0?'▲ +':'▼ '}${dl}%</span></td></tr>`;
}).join('')}</tbody></table></div>
<div class="stitle">Critères modifiés</div>
<div class="card"><table><thead><tr><th>Critère</th><th>Catégorie</th><th>Audit 1</th><th>Audit 2</th><th>Évolution</th></tr></thead>
<tbody>
${comp.filter(c=>c.evolution!=='stable').map(c=>`<tr>
  <td style="max-width:260px">${c.libelle}</td>
  <td><span class="b na" style="font-size:9px">${c.categorie}</span></td>
  <td>${c.valeur_precedent?`<span class="b ${c.valeur_precedent==='CONFORME'?'ok':'ko'}">${c.valeur_precedent==='CONFORME'?'Conforme':'Non conforme'}</span>`:'<span class="b na">—</span>'}</td>
  <td><span class="b ${c.reponse==='CONFORME'?'ok':'ko'}">${c.reponse==='CONFORME'?'Conforme':'Non conforme'}</span></td>
  <td><span class="b ${c.evolution==='ameliore'?'up':c.evolution==='degrade'?'dn':'nw'}">${c.evolution==='ameliore'?'▲ Amélioré':c.evolution==='degrade'?'▼ Dégradé':'✦ Nouveau'}</span></td>
</tr>`).join('')}
${comp.filter(c=>c.evolution==='stable').length?`<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:10px">+ ${comp.filter(c=>c.evolution==='stable').length} critères stables</td></tr>`:''}
</tbody></table></div>
<div class="footer"><strong>AuditPRO360</strong> — Comparaison générée le ${new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'})}</div>
<button class="pbtn noprint" onclick="window.print()">🖨 Imprimer / PDF</button>
</div></body></html>`;

    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.setHeader('Content-Disposition',`inline; filename="comparaison-${audit1}-${audit2}.html"`);
    return res.send(html);
  } catch (err) {
    console.error('[compareAudits]', err);
    return res.status(500).json({ message:'Erreur interne.', detail:err.message });
  }
};

module.exports = { getRapportsStats, getAuditsClotures, listRapports, getRapportDetail, generateRapport, updateRapport, updateNCGravite, exportRapportPDF, compareAudits };