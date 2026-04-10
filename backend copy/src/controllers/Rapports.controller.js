// ============================================================
//  rapports.controller.js  — v3
//  Schéma réel :
//   resultats_audit.reponse  IN ('CONFORME','NON_CONFORME','NA')
//   resultats_audit.gravite  IN ('MAJEUR','MINEUR','OBSERVATION')  [nouveau]
//   audits.statut            IN ('EN_COURS','CLOTURE','ECHOUE')
//   audits.completed_at
//   criteres.libelle, criteres.categorie
//   rapports: + objectif, scope, methodologie, conclusion  [nouveau]
// ============================================================
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

// ══════════════════════════════════════════════════════════════
// GET /rapports/stats
// ══════════════════════════════════════════════════════════════
const getRapportsStats = async (req, res) => {
  try {
    const [kpis] = await sequelize.query(`
      SELECT
        COALESCE(ROUND(AVG(a.score)::numeric, 1), 0)                           AS "conformite",
        COUNT(DISTINCT a.id)                                                    AS "auditsRealises",
        COUNT(DISTINCT a.id) FILTER (WHERE a.statut = 'EN_COURS')              AS "auditEnCours",
        COUNT(DISTINCT a.id) FILTER (WHERE a.statut = 'CLOTURE')               AS "auditsTermines",
        COUNT(DISTINCT ra.id) FILTER (WHERE ra.reponse = 'NON_CONFORME')       AS "nonConformites",
        COUNT(DISTINCT act.id) FILTER (WHERE act.statut != 'CLOTUREE'
                                        AND NOT act.is_ignored)                 AS "actionsOuvertes",
        COUNT(DISTINCT act.id) FILTER (WHERE act.statut = 'CLOTUREE')          AS "actionsCloturees"
      FROM audits a
      LEFT JOIN resultats_audit ra ON ra.audit_id = a.id
      LEFT JOIN actions act        ON act.audit_id = a.id
    `, { type: QueryTypes.SELECT });

    const conformityRaw = await sequelize.query(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', a.started_at), 'Mon') AS name,
        ROUND(AVG(a.score) FILTER (WHERE a.type_audit = 'TECHNIQUE')::numeric,  1) AS tech,
        ROUND(AVG(a.score) FILTER (WHERE a.type_audit = 'SECURITE')::numeric,   1) AS sec,
        ROUND(AVG(a.score) FILTER (WHERE a.type_audit = 'INTERNE')::numeric,    1) AS "int",
        ROUND(AVG(a.score) FILTER (WHERE a.type_audit = 'CERTIFICAT')::numeric, 1) AS cert
      FROM audits a
      WHERE a.started_at >= NOW() - INTERVAL '6 months'
      GROUP BY DATE_TRUNC('month', a.started_at)
      ORDER BY DATE_TRUNC('month', a.started_at)
    `, { type: QueryTypes.SELECT });

    const ncByZone = await sequelize.query(`
      SELECT COALESCE(z.name, 'Sans zone') AS name, COUNT(ra.id) AS value
      FROM resultats_audit ra
      JOIN audits a         ON a.id = ra.audit_id
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z       ON z.id = e.zone_id
      WHERE ra.reponse = 'NON_CONFORME'
      GROUP BY z.id, z.name ORDER BY value DESC LIMIT 8
    `, { type: QueryTypes.SELECT });

    const ZONE_COLORS = ['#f43f5e','#f59e0b','#a78bfa','#06b6d4','#22c55e','#3b82f6','#ec4899','#84cc16'];
    const ncZoneData = ncByZone.map((z, i) => ({
      name: z.name, value: parseInt(z.value) || 0,
      color: ZONE_COLORS[i % ZONE_COLORS.length],
    }));

    const topNC = await sequelize.query(`
      SELECT c.libelle AS name, COUNT(ra.id) AS v
      FROM resultats_audit ra
      JOIN criteres c ON c.id = ra.critere_id
      WHERE ra.reponse = 'NON_CONFORME'
      GROUP BY c.libelle ORDER BY v DESC LIMIT 5
    `, { type: QueryTypes.SELECT });

    const auditeurs = await sequelize.query(`
      SELECT u.name,
        COUNT(DISTINCT a.id)            AS "nbAudits",
        ROUND(AVG(a.score)::numeric, 1) AS "scoreMoyen",
        COUNT(act.id)                   AS "actionsCreees"
      FROM users u
      JOIN audits a         ON a.auditeur_id = u.id
      LEFT JOIN actions act ON act.audit_id  = a.id
      WHERE u.role IN ('AUDITEUR','MANAGER')
      GROUP BY u.id, u.name ORDER BY "scoreMoyen" DESC NULLS LAST LIMIT 10
    `, { type: QueryTypes.SELECT });

    // ── CORRECTION : ra.created_at → ra.checked_at ──────────
    const ncEvolution = await sequelize.query(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', ra.checked_at), 'Mon') AS name,
        COUNT(*) FILTER (WHERE ra.reponse = 'NON_CONFORME') AS nc,
        COUNT(*) FILTER (WHERE ra.reponse = 'CONFORME')     AS conf
      FROM resultats_audit ra
      WHERE ra.checked_at >= NOW() - INTERVAL '6 months'
      GROUP BY DATE_TRUNC('month', ra.checked_at)
      ORDER BY DATE_TRUNC('month', ra.checked_at)
    `, { type: QueryTypes.SELECT });

    return res.json({
      kpis: {
        conformite:      parseFloat(kpis.conformite)       || 0,
        auditsRealises:  parseInt(kpis.auditsRealises)     || 0,
        auditEnCours:    parseInt(kpis.auditEnCours)       || 0,
        auditsTermines:  parseInt(kpis.auditsTermines)     || 0,
        nonConformites:  parseInt(kpis.nonConformites)     || 0,
        actionsOuvertes: parseInt(kpis.actionsOuvertes)    || 0,
        actionsCloturees:parseInt(kpis.actionsCloturees)   || 0,
      },
      conformityByType:    conformityRaw,
      ncZoneData,
      topNC:               topNC.map(r => ({ name: r.name, v: parseInt(r.v) || 0 })),
      ncEvolution:         ncEvolution.map(r => ({ name: r.name, nc: parseInt(r.nc)||0, conf: parseInt(r.conf)||0 })),
      performanceAuditeurs: auditeurs.map(a => ({
        name:    a.name,
        count:   parseInt(a.nbAudits)     || 0,
        score:   parseFloat(a.scoreMoyen) || 0,
        actions: parseInt(a.actionsCreees)|| 0,
      })),
    });
  } catch (err) {
    console.error('[getRapportsStats]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
// GET /rapports/audits-clotures
// ══════════════════════════════════════════════════════════════
const getAuditsClotures = async (req, res) => {
  try {
    const audits = await sequelize.query(`
      SELECT
        a.id, a.type_audit,
        COALESCE(a.score, 0)                                        AS score,
        a.statut,
        a.completed_at                                              AS date_cloture,
        p.date_planifiee,
        u.name                                                      AS auditeur_name,
        COALESCE(z.name, 'N/A')                                     AS zone_name,
        COALESCE(e.name, 'N/A')                                     AS equipement_name,
        (SELECT COUNT(*) FROM resultats_audit ra
         WHERE ra.audit_id = a.id AND ra.reponse = 'NON_CONFORME') AS nb_nc,
        (SELECT COUNT(*) FROM actions act
         WHERE act.audit_id = a.id AND NOT act.is_ignored)         AS nb_actions,
        (SELECT r.id FROM rapports r WHERE r.audit_id = a.id LIMIT 1) AS rapport_id
      FROM audits a
      JOIN planifications p ON p.id = a.planification_id
      JOIN users u          ON u.id = a.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z       ON z.id = e.zone_id
      WHERE a.statut IN ('EN_COURS', 'CLOTURE', 'ECHOUE')
      ORDER BY p.date_planifiee DESC
    `, { type: QueryTypes.SELECT });

    return res.json({ audits });
  } catch (err) {
    console.error('[getAuditsClotures]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
// GET /rapports/list
// ══════════════════════════════════════════════════════════════
const listRapports = async (req, res) => {
  try {
    const rapports = await sequelize.query(`
      SELECT
        r.id, r.audit_id, r.titre, r.statut_rapport,
        r.taux_conformite, r.nb_non_conformites,
        r.nb_actions_ouvertes, r.nb_actions_cloturees,
        r.generated_at, r.updated_at,
        a.type_audit,
        COALESCE(a.score, 0)  AS score,
        a.statut              AS audit_statut,
        p.date_planifiee,
        u.name                AS auditeur_name,
        COALESCE(z.name,'N/A') AS zone_name,
        COALESCE(e.name,'N/A') AS equipement_name
      FROM rapports r
      JOIN audits a         ON a.id = r.audit_id
      JOIN planifications p ON p.id = a.planification_id
      JOIN users u          ON u.id = a.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z       ON z.id = e.zone_id
      ORDER BY r.generated_at DESC
    `, { type: QueryTypes.SELECT });

    return res.json({ rapports });
  } catch (err) {
    console.error('[listRapports]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
// GET /rapports/:id  — Rapport final complet
// ══════════════════════════════════════════════════════════════
const getRapportDetail = async (req, res) => {
  try {
    const { id } = req.params;

    const [rapport] = await sequelize.query(`
      SELECT
        r.*,
        a.type_audit,
        COALESCE(a.score, 0)  AS score,
        a.statut              AS audit_statut,
        a.completed_at        AS date_cloture,
        a.auditeur_id,
        a.total_checks, a.checks_ok, a.checks_nok,
        p.date_planifiee,
        u.name                AS auditeur_name,
        u.email               AS auditeur_email,
        COALESCE(z.name,'N/A')  AS zone_name,
        COALESCE(e.name,'N/A')  AS equipement_name
      FROM rapports r
      JOIN audits a         ON a.id = r.audit_id
      JOIN planifications p ON p.id = a.planification_id
      JOIN users u          ON u.id = a.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z       ON z.id = e.zone_id
      WHERE r.id = :id
    `, { replacements: { id }, type: QueryTypes.SELECT });

    if (!rapport) return res.status(404).json({ message: 'Rapport introuvable.' });

    const nonConformites = await sequelize.query(`
      SELECT
        ra.id,
        CONCAT('NC-', LPAD(ROW_NUMBER() OVER (ORDER BY ra.id)::text, 3, '0')) AS reference,
        c.libelle                              AS description,
        COALESCE(c.categorie, 'Général')       AS categorie,
        ra.commentaire,
        ra.photo_urls                          AS photos_urls,
        ra.reponse                             AS resultat_statut,
        ra.ssh_output                          AS valeur_mesuree,
        COALESCE(ra.gravite, 'MINEUR')         AS gravite
      FROM resultats_audit ra
      JOIN criteres c ON c.id = ra.critere_id
      WHERE ra.audit_id = :auditId AND ra.reponse = 'NON_CONFORME'
      ORDER BY
        CASE COALESCE(ra.gravite,'MINEUR') WHEN 'MAJEUR' THEN 1 WHEN 'MINEUR' THEN 2 ELSE 3 END,
        c.ordre
    `, { replacements: { auditId: rapport.audit_id }, type: QueryTypes.SELECT });

    const observations = await sequelize.query(`
      SELECT
        ra.id,
        CONCAT('OBS-', LPAD(ROW_NUMBER() OVER (ORDER BY ra.id)::text, 3, '0')) AS reference,
        c.libelle                         AS description,
        COALESCE(c.categorie, 'Général')  AS categorie,
        ra.commentaire,
        ra.reponse                        AS resultat_statut
      FROM resultats_audit ra
      JOIN criteres c ON c.id = ra.critere_id
      WHERE ra.audit_id = :auditId
        AND ra.reponse = 'NA'
        AND ra.commentaire IS NOT NULL AND ra.commentaire <> ''
      ORDER BY c.ordre
    `, { replacements: { auditId: rapport.audit_id }, type: QueryTypes.SELECT });

    const actions = await sequelize.query(`
      SELECT
        act.id, act.description, act.type, act.statut,
        act.responsable_id,
        u.name         AS responsable_name,
        act.date_limite,
        act.commentaire,
        act.is_ignored,
        act.created_at,
        act.date_cloture
      FROM actions act
      LEFT JOIN users u ON u.id = act.responsable_id
      WHERE act.audit_id = :auditId AND NOT act.is_ignored
      ORDER BY act.statut = 'CLOTUREE', act.created_at
    `, { replacements: { auditId: rapport.audit_id }, type: QueryTypes.SELECT });

    const byCategorie = await sequelize.query(`
      SELECT
        COALESCE(c.categorie, 'Général') AS categorie,
        COUNT(*)                                              AS total,
        COUNT(*) FILTER (WHERE ra.reponse = 'CONFORME')      AS conformes,
        COUNT(*) FILTER (WHERE ra.reponse = 'NON_CONFORME')  AS non_conformes,
        COUNT(*) FILTER (WHERE ra.reponse = 'NA')            AS na_count
      FROM resultats_audit ra
      JOIN criteres c ON c.id = ra.critere_id
      WHERE ra.audit_id = :auditId
      GROUP BY c.categorie
      ORDER BY non_conformes DESC
    `, { replacements: { auditId: rapport.audit_id }, type: QueryTypes.SELECT });

    const ncByGravite = await sequelize.query(`
      SELECT
        COALESCE(gravite,'MINEUR') AS gravite,
        COUNT(*) AS count
      FROM resultats_audit
      WHERE audit_id = :auditId AND reponse = 'NON_CONFORME'
      GROUP BY gravite
    `, { replacements: { auditId: rapport.audit_id }, type: QueryTypes.SELECT });

    return res.json({
      rapport,
      nonConformites,
      observations,
      actions,
      byCategorie: byCategorie.map(r => ({
        ...r,
        total:        parseInt(r.total)        || 0,
        conformes:    parseInt(r.conformes)    || 0,
        non_conformes:parseInt(r.non_conformes)|| 0,
      })),
      ncByGravite,
    });
  } catch (err) {
    console.error('[getRapportDetail]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
// POST /rapports/generate/:auditId
// ══════════════════════════════════════════════════════════════
const generateRapport = async (req, res) => {
  try {
    const { auditId } = req.params;

    const [audit] = await sequelize.query(`
      SELECT
        a.*, p.date_planifiee,
        u.name                  AS auditeur_name,
        COALESCE(z.name,'N/A')  AS zone_name,
        COALESCE(e.name,'N/A')  AS equipement_name
      FROM audits a
      JOIN planifications p ON p.id = a.planification_id
      JOIN users u          ON u.id = a.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z       ON z.id = e.zone_id
      WHERE a.id = :id
    `, { replacements: { id: auditId }, type: QueryTypes.SELECT });

    if (!audit) return res.status(404).json({ message: 'Audit introuvable.' });

    const [stats] = await sequelize.query(`
      SELECT
        COUNT(*)                                             AS total,
        COUNT(*) FILTER (WHERE reponse = 'CONFORME')        AS conformes,
        COUNT(*) FILTER (WHERE reponse = 'NON_CONFORME')    AS non_conformes,
        COUNT(*) FILTER (WHERE reponse = 'NA')              AS na
      FROM resultats_audit WHERE audit_id = :id
    `, { replacements: { id: auditId }, type: QueryTypes.SELECT });

    const [actStats] = await sequelize.query(`
      SELECT
        COUNT(*) FILTER (WHERE statut = 'CLOTUREE')        AS cloturees,
        COUNT(*) FILTER (WHERE statut != 'CLOTUREE'
                          AND NOT is_ignored)               AS ouvertes
      FROM actions WHERE audit_id = :id
    `, { replacements: { id: auditId }, type: QueryTypes.SELECT });

    const [majStats] = await sequelize.query(`
      SELECT COUNT(*) AS majeurs
      FROM resultats_audit
      WHERE audit_id = :id AND reponse = 'NON_CONFORME'
        AND COALESCE(gravite,'MINEUR') = 'MAJEUR'
    `, { replacements: { id: auditId }, type: QueryTypes.SELECT });

    const total    = parseInt(stats.total)         || 0;
    const nc       = parseInt(stats.non_conformes) || 0;
    const conf     = parseInt(stats.conformes)     || 0;
    const majeurs  = parseInt(majStats.majeurs)    || 0;
    const tauxConf = audit.score
      ? Math.round(parseFloat(audit.score) * 10) / 10
      : total > 0 ? Math.round((conf / total) * 1000) / 10 : 0;

    const dateAudit = audit.date_planifiee
      ? new Date(audit.date_planifiee).toLocaleDateString('fr-FR')
      : 'N/A';

    const titre = `Rapport Audit ${audit.type_audit} — ${audit.equipement_name} — ${dateAudit}`;

    const synthese = `Audit ${audit.type_audit} réalisé le ${dateAudit} sur ${audit.equipement_name} (${audit.zone_name}) par ${audit.auditeur_name}. Score global : ${tauxConf}% — ${total} critères évalués, ${nc} non-conformité(s) relevée(s)${majeurs > 0 ? ` dont ${majeurs} majeures` : ''}.`;

    const objectif = `Vérifier la conformité aux procédures internes de type ${audit.type_audit} sur l'équipement ${audit.equipement_name} dans la zone ${audit.zone_name}. Évaluer l'efficacité du système de management et identifier les axes d'amélioration.`;

    const scope = `Zone auditée : ${audit.zone_name}. Équipement : ${audit.equipement_name}. Périmètre : ${total} critères couvrant les procédures opérationnelles, la sécurité et la documentation.`;

    const methodologie = `Checklist digitale AuditPro360 avec ${total} critères. ${audit.criteres_ssh > 0 ? `${audit.criteres_ssh} critères SSH exécutés automatiquement. ` : ''}Observations terrain directes et analyse des résultats en temps réel.`;

    const pointsForts = tauxConf >= 80
      ? `Taux de conformité élevé (${tauxConf}%). Bonne maîtrise globale des ${conf} critères conformes.`
      : tauxConf >= 60
      ? `Conformité acceptable (${tauxConf}%). ${conf} critères conformes sur ${total} évalués.`
      : `${conf} critères conformes identifiés. Des améliorations substantielles sont nécessaires.`;

    const pointsAmelioration = nc > 0
      ? `${nc} non-conformité(s) détectée(s)${majeurs > 0 ? ` dont ${majeurs} majeures prioritaires` : ''}. Actions correctives requises dans les délais définis.`
      : 'Aucune non-conformité. Maintenir la vigilance et documenter les bonnes pratiques.';

    const conclusion = nc === 0
      ? `Le système audité est pleinement conforme (${tauxConf}%). Aucune action corrective requise. Recommandation : maintenir les pratiques en place.`
      : majeurs > 0
      ? `Audit ${tauxConf >= 60 ? 'globalement acceptable' : 'critique'} (${tauxConf}%). ${majeurs} NC majeures nécessitent une réponse immédiate. Réunion de suivi à planifier sous 15 jours.`
      : `Système globalement conforme (${tauxConf}%). ${nc} non-conformité(s) mineure(s) à corriger dans les 30 jours. Prochaine revue après clôture des actions.`;

    const recommendations = nc >= 5
      ? `Priorité HAUTE : ${nc} NC détectées${majeurs > 0 ? ` dont ${majeurs} majeures` : ''}. Réunion de suivi dans les 15 jours. Désigner un référent par zone.`
      : nc >= 2
      ? `Priorité MOYENNE : traiter les ${nc} actions correctives sous 30 jours et vérifier leur efficacité.`
      : nc === 1
      ? 'Priorité FAIBLE : 1 non-conformité à traiter. Clôturer l\'action corrective sous 30 jours.'
      : 'Audit conforme. Maintenir le niveau et documenter les bonnes pratiques.';

    const ouvertes  = parseInt(actStats.ouvertes)  || 0;
    const cloturees = parseInt(actStats.cloturees) || 0;

    const existing = await sequelize.query(
      'SELECT id FROM rapports WHERE audit_id = :auditId',
      { replacements: { auditId }, type: QueryTypes.SELECT }
    );

    let rapportId;
    if (existing.length > 0) {
      await sequelize.query(`
        UPDATE rapports SET
          titre                = :titre,
          taux_conformite      = :tauxConf,
          nb_non_conformites   = :nc,
          nb_actions_ouvertes  = :ouvertes,
          nb_actions_cloturees = :cloturees,
          points_forts         = :pf,
          points_amelioration  = :pa,
          synthese             = :syn,
          recommendations_ia   = :rec,
          objectif             = :objectif,
          scope                = :scope,
          methodologie         = :methodologie,
          conclusion           = :conclusion,
          statut_rapport       = 'GENERE',
          updated_at           = NOW()
        WHERE audit_id = :auditId
      `, {
        replacements: {
          titre, tauxConf, nc, ouvertes, cloturees,
          pf: pointsForts, pa: pointsAmelioration,
          syn: synthese, rec: recommendations,
          objectif, scope, methodologie, conclusion,
          auditId,
        },
        type: QueryTypes.UPDATE,
      });
      rapportId = existing[0].id;
    } else {
      const [result] = await sequelize.query(`
        INSERT INTO rapports
          (audit_id, titre, taux_conformite, nb_non_conformites,
           nb_actions_ouvertes, nb_actions_cloturees,
           points_forts, points_amelioration, synthese, recommendations_ia,
           objectif, scope, methodologie, conclusion,
           statut_rapport, generated_at, updated_at)
        VALUES
          (:auditId, :titre, :tauxConf, :nc, :ouvertes, :cloturees,
           :pf, :pa, :syn, :rec,
           :objectif, :scope, :methodologie, :conclusion,
           'GENERE', NOW(), NOW())
        RETURNING id
      `, {
        replacements: {
          auditId, titre, tauxConf, nc, ouvertes, cloturees,
          pf: pointsForts, pa: pointsAmelioration,
          syn: synthese, rec: recommendations,
          objectif, scope, methodologie, conclusion,
        },
        type: QueryTypes.INSERT,
      });
      rapportId = result[0]?.id;
    }

    return res.json({ message: 'Rapport généré.', rapportId });
  } catch (err) {
    console.error('[generateRapport]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
// PUT /rapports/:id  — Mise à jour manuelle
// ══════════════════════════════════════════════════════════════
const updateRapport = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      titre, synthese, points_forts, points_amelioration,
      recommendations_ia, statut_rapport,
      objectif, scope, methodologie, conclusion,
    } = req.body;

    await sequelize.query(`
      UPDATE rapports SET
        titre               = COALESCE(:titre,   titre),
        synthese            = COALESCE(:syn,      synthese),
        points_forts        = COALESCE(:pf,       points_forts),
        points_amelioration = COALESCE(:pa,       points_amelioration),
        recommendations_ia  = COALESCE(:rec,      recommendations_ia),
        statut_rapport      = COALESCE(:statut,   statut_rapport),
        objectif            = COALESCE(:objectif, objectif),
        scope               = COALESCE(:scope,    scope),
        methodologie        = COALESCE(:methodologie, methodologie),
        conclusion          = COALESCE(:conclusion,   conclusion),
        updated_at          = NOW()
      WHERE id = :id
    `, {
      replacements: {
        id,
        titre: titre || null, syn: synthese || null,
        pf: points_forts || null, pa: points_amelioration || null,
        rec: recommendations_ia || null, statut: statut_rapport || null,
        objectif: objectif || null, scope: scope || null,
        methodologie: methodologie || null, conclusion: conclusion || null,
      },
      type: QueryTypes.UPDATE,
    });

    return res.json({ message: 'Rapport mis à jour.' });
  } catch (err) {
    console.error('[updateRapport]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
// PUT /rapports/:rapportId/nc/:ncId/gravite  — Modifier gravité NC
// ══════════════════════════════════════════════════════════════
const updateNCGravite = async (req, res) => {
  try {
    const { ncId } = req.params;
    const { gravite } = req.body;
    const allowed = ['MAJEUR','MINEUR','OBSERVATION'];
    if (!allowed.includes(gravite)) {
      return res.status(400).json({ message: 'Gravité invalide.' });
    }
    await sequelize.query(
      'UPDATE resultats_audit SET gravite = :gravite WHERE id = :id',
      { replacements: { gravite, id: ncId }, type: QueryTypes.UPDATE }
    );
    return res.json({ message: 'Gravité mise à jour.' });
  } catch (err) {
    console.error('[updateNCGravite]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

module.exports = {
  getRapportsStats,
  getAuditsClotures,
  listRapports,
  getRapportDetail,
  generateRapport,
  updateRapport,
  updateNCGravite,
};