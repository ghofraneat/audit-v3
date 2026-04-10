// ============================================================
//  src/controllers/missions.controller.js  — v5 FINAL
//  ✅ FIX : lancerAudit utilise une transaction atomique
//  ✅ FIX : roleFilter séparé MANAGER / AUDITEUR
//  ✅ FIX : mapping snake_case pour le frontend
// ============================================================
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

// ── Liste des missions ────────────────────────────────────────
const getMissions = async (req, res) => {
  try {
    const {
      search = '', page = 1, limit = 10,
      statut = '', zone = '', typeAudit = '',
      dateFrom = '', dateTo = '',
    } = req.query;

    const offset   = (parseInt(page) - 1) * parseInt(limit);
    const userId   = req.user.id;
    const userRole = req.user.role;

    // ADMIN   → voit tout
    // MANAGER → voit ses planifications créées (manager_id)
    // AUDITEUR→ voit uniquement ses missions assignées (auditeur_id)
    let roleFilter;
    if (userRole === 'ADMIN') {
      roleFilter = '';
    } else if (userRole === 'MANAGER') {
      roleFilter = `AND p.manager_id = :userId`;
    } else {
      roleFilter = `AND p.auditeur_id = :userId`;
    }

    const searchFilter = search
      ? `AND (u_aud.name ILIKE :search OR z.name ILIKE :search OR e.name ILIKE :search OR cl.name ILIKE :search)`
      : '';

    const statutFilter = statut
      ? `AND (
          CASE
            WHEN a.statut = 'CLOTURE' AND a.score >= 70 THEN 'Terminé'
            WHEN a.statut = 'CLOTURE' AND a.score < 70  THEN 'Alerte'
            WHEN a.statut = 'EN_COURS'                  THEN 'En cours'
            WHEN a.statut = 'ECHOUE'                    THEN 'Alerte'
            WHEN p.statut = 'TERMINE'                   THEN 'Terminé'
            WHEN p.statut = 'EN_COURS'                  THEN 'En cours'
            WHEN p.statut = 'ANNULE'                    THEN 'Annulé'
            ELSE 'Planifié'
          END
        ) = :statut`
      : '';

    const zoneFilter     = zone      ? `AND z.name ILIKE :zone`           : '';
    const typeFilter     = typeAudit ? `AND p.type_audit = :typeAudit`     : '';
    const dateFromFilter = dateFrom  ? `AND p.date_planifiee >= :dateFrom` : '';
    const dateToFilter   = dateTo    ? `AND p.date_planifiee <= :dateTo`   : '';

    const replacements = {
      userId,
      search:    `%${search}%`,
      limit:     parseInt(limit),
      offset,
      statut:    statut    || null,
      zone:      `%${zone}%`,
      typeAudit: typeAudit || null,
      dateFrom:  dateFrom  || null,
      dateTo:    dateTo    || null,
    };

    const WHERE = `WHERE 1=1 ${roleFilter} ${searchFilter} ${statutFilter} ${zoneFilter} ${typeFilter} ${dateFromFilter} ${dateToFilter}`;

    const missions = await sequelize.query(
      `SELECT
        p.id,
        CONCAT('AUD-', EXTRACT(YEAR FROM p.date_planifiee), '-', LPAD(p.id::text, 3, '0')) as mission_id,
        cl.name                    as title,
        p.type_audit,
        p.date_planifiee           as date,
        p.statut                   as plan_statut,
        p.notes,
        COALESCE(z.name, 'N/A')    as zone,
        COALESCE(e.name, 'N/A')    as equipement,
        COALESCE(e.identifier, '') as ligne,
        u_aud.name                 as auditeur,
        u_aud.id                   as auditeur_id,
        u_mgr.name                 as manager,
        u_mgr.id                   as manager_id,
        a.id                       as audit_id,
        a.statut                   as audit_statut,
        a.score,
        a.started_at,
        a.completed_at,
        cl.id                      as checklist_id,
        cl.passing_threshold,
        (SELECT COUNT(*) FROM criteres c WHERE c.checklist_id = cl.id) as nb_criteres
       FROM planifications p
       JOIN users u_aud   ON u_aud.id = p.auditeur_id
       JOIN users u_mgr   ON u_mgr.id = p.manager_id
       JOIN checklists cl ON cl.id    = p.checklist_id
       LEFT JOIN equipements e ON e.id = p.equipement_id
       LEFT JOIN zones z       ON z.id = e.zone_id
       LEFT JOIN audits a      ON a.planification_id = p.id
       ${WHERE}
       ORDER BY p.date_planifiee DESC
       LIMIT :limit OFFSET :offset`,
      { replacements, type: QueryTypes.SELECT }
    );

    const [{ total }] = await sequelize.query(
      `SELECT COUNT(*) as total
       FROM planifications p
       JOIN users u_aud   ON u_aud.id = p.auditeur_id
       JOIN checklists cl ON cl.id    = p.checklist_id
       LEFT JOIN equipements e ON e.id = p.equipement_id
       LEFT JOIN zones z       ON z.id = e.zone_id
       LEFT JOIN audits a      ON a.planification_id = p.id
       ${WHERE}`,
      { replacements, type: QueryTypes.SELECT }
    );

    const zones = await sequelize.query(
      `SELECT DISTINCT z.name FROM zones z
       JOIN equipements e ON e.zone_id = z.id
       JOIN planifications p ON p.equipement_id = e.id
       WHERE 1=1 ${roleFilter} ORDER BY z.name`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );

    const formatted = missions.map(m => ({
      id:                m.id,
      mission_id:        m.mission_id,
      title:             m.title,
      typeAudit:         m.type_audit,
      date:              m.date ? new Date(m.date).toISOString().slice(0, 10) : null,
      zone:              m.zone,
      equipement:        m.equipement,
      ligne:             m.ligne,
      auditeur:          m.auditeur,
      auditeur_id:       m.auditeur_id,
      manager:           m.manager,
      manager_id:        m.manager_id,
      notes:             m.notes || '',
      audit_id:          m.audit_id    || null,
      plan_statut:       m.plan_statut,
      audit_statut:      m.audit_statut || null,
      score:             m.score ? Math.round(parseFloat(m.score)) : null,
      checklist_id:      m.checklist_id,
      nb_criteres:       parseInt(m.nb_criteres) || 0,
      passing_threshold: parseFloat(m.passing_threshold) || 70,
    }));

    return res.status(200).json({
      missions: formatted,
      total:    parseInt(total),
      page:     parseInt(page),
      pages:    Math.ceil(parseInt(total) / parseInt(limit)),
      filterOptions: {
        zones:   zones.map(z => z.name),
        types:   ['TECHNIQUE', 'SECURITE', 'INTERNE', 'EXTERNE', 'CERTIFICAT'],
        statuts: ['Planifié', 'En cours', 'Terminé', 'Alerte', 'Annulé'],
      },
    });
  } catch (err) {
    console.error('[missions] getMissions:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ── Export CSV ────────────────────────────────────────────────
const exportMissions = async (req, res) => {
  try {
    const {
      format = 'csv', statut = '', zone = '',
      typeAudit = '', dateFrom = '', dateTo = '',
    } = req.query;
    const userId   = req.user.id;
    const userRole = req.user.role;

    let roleFilter;
    if (userRole === 'ADMIN')        roleFilter = '';
    else if (userRole === 'MANAGER') roleFilter = `AND p.manager_id = :userId`;
    else                             roleFilter = `AND p.auditeur_id = :userId`;

    const statutFilter   = statut    ? `AND p.statut = :statut`            : '';
    const zoneFilter     = zone      ? `AND z.name ILIKE :zone`            : '';
    const typeFilter     = typeAudit ? `AND p.type_audit = :typeAudit`     : '';
    const dateFromFilter = dateFrom  ? `AND p.date_planifiee >= :dateFrom` : '';
    const dateToFilter   = dateTo    ? `AND p.date_planifiee <= :dateTo`   : '';

    const missions = await sequelize.query(
      `SELECT
        CONCAT('AUD-', EXTRACT(YEAR FROM p.date_planifiee), '-', LPAD(p.id::text, 3, '0')) as "Mission ID",
        cl.name                as "Checklist",
        p.type_audit           as "Type",
        p.date_planifiee::date as "Date",
        COALESCE(z.name,'N/A') as "Zone",
        COALESCE(e.name,'N/A') as "Equipement",
        u_aud.name             as "Auditeur",
        u_mgr.name             as "Manager",
        COALESCE(a.statut, p.statut)    as "Statut",
        COALESCE(a.score::text,'—')     as "Score",
        COALESCE(a.checks_ok::text,'—') as "Conformes",
        COALESCE(a.checks_nok::text,'—') as "Non conformes"
       FROM planifications p
       JOIN users u_aud ON u_aud.id = p.auditeur_id
       JOIN users u_mgr ON u_mgr.id = p.manager_id
       JOIN checklists cl ON cl.id = p.checklist_id
       LEFT JOIN equipements e ON e.id = p.equipement_id
       LEFT JOIN zones z ON z.id = e.zone_id
       LEFT JOIN audits a ON a.planification_id = p.id
       WHERE 1=1 ${roleFilter} ${statutFilter} ${zoneFilter} ${typeFilter} ${dateFromFilter} ${dateToFilter}
       ORDER BY p.date_planifiee DESC`,
      {
        replacements: {
          userId,
          statut:    statut    || null,
          zone:      `%${zone}%`,
          typeAudit: typeAudit || null,
          dateFrom:  dateFrom  || null,
          dateTo:    dateTo    || null,
        },
        type: QueryTypes.SELECT,
      }
    );

    if (format === 'json') {
      res.setHeader('Content-Disposition', 'attachment; filename="missions.json"');
      res.setHeader('Content-Type', 'application/json');
      return res.json(missions);
    }

    if (missions.length === 0) return res.status(200).send('Aucune donnée');

    const headers = Object.keys(missions[0]);
    const csv = [
      headers.join(';'),
      ...missions.map(row =>
        headers.map(h => `"${(row[h] ?? '').toString().replace(/"/g, '""')}"`).join(';')
      ),
    ].join('\n');

    res.setHeader('Content-Disposition', `attachment; filename="missions_${new Date().toISOString().slice(0, 10)}.csv"`);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    return res.send('\uFEFF' + csv);
  } catch (err) {
    console.error('[missions] exportMissions:', err);
    return res.status(500).json({ message: 'Erreur export.' });
  }
};

// ── Détail mission ────────────────────────────────────────────
const getMissionDetail = async (req, res) => {
  try {
    const { id }   = req.params;
    const userId   = req.user.id;
    const userRole = req.user.role;

    const [plan] = await sequelize.query(
      `SELECT p.id, p.type_audit, p.date_planifiee, p.statut as plan_statut, p.notes,
        p.auditeur_id, p.manager_id,
        cl.id as checklist_id, cl.name as checklist_name, cl.passing_threshold, cl.version,
        COALESCE(z.name,'N/A') as zone, COALESCE(e.name,'N/A') as equipement,
        COALESCE(e.identifier,'') as ligne,
        u_aud.name as auditeur, u_mgr.name as manager,
        a.id as audit_id, a.statut as audit_statut,
        a.score, a.total_checks, a.checks_ok, a.checks_nok,
        a.observations, a.started_at, a.completed_at
       FROM planifications p
       JOIN checklists cl ON cl.id    = p.checklist_id
       JOIN users u_aud   ON u_aud.id = p.auditeur_id
       JOIN users u_mgr   ON u_mgr.id = p.manager_id
       LEFT JOIN equipements e ON e.id = p.equipement_id
       LEFT JOIN zones z       ON z.id = e.zone_id
       LEFT JOIN audits a      ON a.planification_id = p.id
       WHERE p.id = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (!plan) return res.status(404).json({ message: 'Mission introuvable.' });

    // Contrôle d'accès
    if (userRole === 'AUDITEUR' && plan.auditeur_id !== userId) {
      return res.status(403).json({ message: 'Accès refusé.' });
    }
    if (userRole === 'MANAGER' && plan.manager_id !== userId) {
      return res.status(403).json({ message: 'Accès refusé.' });
    }

    const criteres = await sequelize.query(
      `SELECT c.id, c.libelle, c.categorie, c.type, c.criticite,
              c.coefficient, c.ordre, c.instruction,
              c.mode_verification, c.ssh_command, c.ssh_expected,
              ra.reponse, ra.commentaire, ra.points_obtenus,
              ra.photo_urls, ra.ssh_output, ra.mode_saisie
       FROM criteres c
       LEFT JOIN resultats_audit ra ON ra.critere_id = c.id AND ra.audit_id = :auditId
       WHERE c.checklist_id = :checklistId
       ORDER BY c.categorie NULLS LAST, c.ordre`,
      { replacements: { checklistId: plan.checklist_id, auditId: plan.audit_id || 0 }, type: QueryTypes.SELECT }
    );

    const categoriesMap = {};
    criteres.forEach(c => {
      const cat = c.categorie || 'Général';
      if (!categoriesMap[cat]) categoriesMap[cat] = [];
      categoriesMap[cat].push({
        id:               c.id,
        libelle:          c.libelle,
        type:             c.type,
        criticite:        c.criticite,
        coefficient:      c.coefficient,
        instruction:      c.instruction,
        modeVerification: c.mode_verification || 'MANUEL',
        sshCommand:       c.ssh_command  || null,
        reponse:          c.reponse      || null,
        commentaire:      c.commentaire  || '',
        pointsObtenus:    c.points_obtenus,
        photoUrls:        c.photo_urls   || [],
        sshOutput:        c.ssh_output   || null,
        modeSaisie:       c.mode_saisie  || 'MANUEL',
      });
    });

    return res.status(200).json({
      id:               plan.id,
      typeAudit:        plan.type_audit,
      date:             plan.date_planifiee,
      planStatut:       plan.plan_statut,
      notes:            plan.notes,
      zone:             plan.zone,
      equipement:       plan.equipement,
      ligne:            plan.ligne,
      auditeur:         plan.auditeur,
      auditeurId:       plan.auditeur_id,
      manager:          plan.manager,
      managerId:        plan.manager_id,
      checklistId:      plan.checklist_id,
      checklistName:    plan.checklist_name,
      passingThreshold: parseFloat(plan.passing_threshold) || 70,
      checklistVersion: plan.version,
      auditId:          plan.audit_id    || null,
      auditStatut:      plan.audit_statut || null,
      score:            plan.score ? Math.round(parseFloat(plan.score)) : null,
      totalChecks:      plan.total_checks || 0,
      checksOk:         plan.checks_ok   || 0,
      checksNok:        plan.checks_nok  || 0,
      observations:     plan.observations || null,
      startedAt:        plan.started_at,
      completedAt:      plan.completed_at,
      categories:       categoriesMap,
      nbCriteres:       criteres.length,
    });
  } catch (err) {
    console.error('[missions] getMissionDetail:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ── Lancer un audit ───────────────────────────────────────────
const lancerAudit = async (req, res) => {
  try {
    const { id }   = req.params;
    const userId   = req.user.id;
    const userRole = req.user.role;

    // 1. Vérifier que la mission existe
    const [plan] = await sequelize.query(
      `SELECT * FROM planifications WHERE id = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    if (!plan) return res.status(404).json({ message: 'Mission introuvable.' });

    // 2. Vérifier accès
    if (userRole !== 'ADMIN' && plan.auditeur_id !== userId) {
      return res.status(403).json({
        message: "Vous n'êtes pas l'auditeur assigné à cette mission.",
        detail: { userId, auditeur_id: plan.auditeur_id },
      });
    }

    // 3. Vérifier si audit déjà lancé
    const [existing] = await sequelize.query(
      `SELECT id FROM audits WHERE planification_id = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    if (existing) {
      return res.status(409).json({ message: 'Un audit est déjà lancé.', auditId: existing.id });
    }

    // 4. ✅ Transaction atomique — si une requête échoue, tout est annulé
    const auditId = await sequelize.transaction(async (t) => {

      // INSERT audit
      const [rows] = await sequelize.query(
        `INSERT INTO audits
           (planification_id, auditeur_id, type_audit, statut, total_checks, checks_ok, checks_nok, started_at)
         VALUES
           (:planId, :auditeurId, :typeAudit, 'EN_COURS', 0, 0, 0, NOW())
         RETURNING id`,
        {
          replacements: {
            planId:     id,
            auditeurId: plan.auditeur_id,
            typeAudit:  plan.type_audit || 'TECHNIQUE',
          },
          type: QueryTypes.RAW,
          transaction: t,
        }
      );

      const newAuditId = rows[0]?.id;
      if (!newAuditId) throw new Error("L'insertion de l'audit n'a pas retourné d'id.");

      // UPDATE statut planification
      await sequelize.query(
        `UPDATE planifications SET statut = 'EN_COURS' WHERE id = :id`,
        { replacements: { id }, type: QueryTypes.UPDATE, transaction: t }
      );

      // UPDATE alertes
      await sequelize.query(
        `UPDATE alertes SET is_lu = true
         WHERE planification_id = :planId AND type = 'RAPPEL_JOUR'`,
        { replacements: { planId: id }, type: QueryTypes.UPDATE, transaction: t }
      );

      return newAuditId;
    });

    console.log(`[lancerAudit] ✅ Audit #${auditId} créé pour planif#${id} par user#${userId}`);
    return res.status(201).json({ message: 'Audit lancé.', auditId });

  } catch (err) {
    console.error('[lancerAudit] ERREUR:', err.message, err.stack);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ── Supprimer une mission ─────────────────────────────────────
const supprimerMission = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const [plan] = await sequelize.query(
      `SELECT * FROM planifications WHERE id = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    if (!plan) return res.status(404).json({ message: 'Mission introuvable.' });

    if (req.user.role !== 'ADMIN' && plan.manager_id !== userId) {
      return res.status(403).json({ message: 'Seul le manager créateur peut supprimer cette mission.' });
    }

    const [audit] = await sequelize.query(
      `SELECT id FROM audits WHERE planification_id = :id AND statut = 'EN_COURS'`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    if (audit) {
      return res.status(409).json({ message: 'Impossible de supprimer une mission avec un audit en cours.' });
    }

    await sequelize.query(
      `DELETE FROM planifications WHERE id = :id`,
      { replacements: { id }, type: QueryTypes.DELETE }
    );

    return res.status(200).json({ message: 'Mission supprimée.' });
  } catch (err) {
    console.error('[missions] supprimerMission:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ── Helper statut ─────────────────────────────────────────────
function resolveStatut(planStatut, auditStatut, score) {
  if (auditStatut === 'CLOTURE')  return parseFloat(score) >= 70 ? 'Terminé' : 'Alerte';
  if (auditStatut === 'EN_COURS') return 'En cours';
  if (auditStatut === 'ECHOUE')   return 'Alerte';
  if (planStatut  === 'TERMINE')  return 'Terminé';
  if (planStatut  === 'EN_COURS') return 'En cours';
  if (planStatut  === 'ANNULE')   return 'Annulé';
  return 'Planifié';
}

module.exports = { getMissions, getMissionDetail, lancerAudit, supprimerMission, exportMissions };