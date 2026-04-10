// src/controllers/audit_execution.controller.js — v2
// Ajoute notifications lors de la clôture et ajout d'actions
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');
const { onAuditCloture, onActionAssignee } = require('../services/notification.service');

// GET: Charger l'audit (inchangé)
const getAuditExecution = async (req, res) => {
  try {
    const { planifId } = req.params;
    const [plan] = await sequelize.query(`
      SELECT p.id, p.type_audit, p.date_planifiee, p.statut as plan_statut,
        cl.id as checklist_id, cl.name as checklist_name, cl.passing_threshold,
        COALESCE(z.name,'N/A') as zone,
        COALESCE(e.name,'N/A') as equipement,
        COALESCE(e.identifier,'') as ligne,
        u_aud.name as auditeur, u_aud.id as auditeur_id,
        u_mgr.name as manager, u_mgr.id as manager_id,
        a.id as audit_id, a.statut as audit_statut,
        a.score, a.checks_ok, a.checks_nok, a.observations, a.started_at
      FROM planifications p
      JOIN checklists cl ON cl.id=p.checklist_id
      JOIN users u_aud   ON u_aud.id=p.auditeur_id
      JOIN users u_mgr   ON u_mgr.id=p.manager_id
      LEFT JOIN equipements e ON e.id=p.equipement_id
      LEFT JOIN zones z ON z.id=e.zone_id
      LEFT JOIN audits a ON a.planification_id=p.id
      WHERE p.id=:planifId`,
      { replacements:{planifId}, type:QueryTypes.SELECT }
    );
    if (!plan) return res.status(404).json({ message:'Mission introuvable.' });

    const criteres = await sequelize.query(`
      SELECT c.id,c.libelle,c.categorie,c.type,c.criticite,
             c.coefficient,c.ordre,c.instruction,
             c.mode_verification,c.ssh_command,c.ssh_expected,
             ra.id as resultat_id, ra.reponse,ra.commentaire,ra.points_obtenus,
             ra.ssh_output,ra.mode_saisie,
             (SELECT COUNT(*) FROM actions act WHERE act.audit_id=:auditId
              AND act.description ILIKE '%'||LEFT(c.libelle,30)||'%') as nb_actions
      FROM criteres c
      LEFT JOIN resultats_audit ra ON ra.critere_id=c.id AND ra.audit_id=:auditId
      WHERE c.checklist_id=:checklistId
      ORDER BY c.categorie,c.ordre`,
      { replacements:{checklistId:plan.checklist_id,auditId:plan.audit_id||0}, type:QueryTypes.SELECT }
    );

    const actions = plan.audit_id ? await sequelize.query(`
      SELECT act.id,act.description,act.type,act.statut,
             act.date_limite,u.name as responsable,act.critere_ref
      FROM actions act
      LEFT JOIN users u ON u.id=act.responsable_id
      WHERE act.audit_id=:auditId ORDER BY act.created_at`,
      { replacements:{auditId:plan.audit_id}, type:QueryTypes.SELECT }
    ) : [];

    const categories = {};
    for (const c of criteres) {
      const cat = c.categorie||'Général';
      if (!categories[cat]) categories[cat] = [];
      categories[cat].push({
        id:c.id, libelle:c.libelle, categorie:cat, criticite:c.criticite,
        coefficient:parseFloat(c.coefficient)||1, instruction:c.instruction,
        resultatId:c.resultat_id||null, reponse:c.reponse||null,
        commentaire:c.commentaire||'', pointsObtenus:c.points_obtenus,
        nbActions:parseInt(c.nb_actions)||0,
        modeVerification:c.mode_verification||'MANUEL',
        sshCommand:c.ssh_command||null, sshExpected:c.ssh_expected||null,
        sshOutput:c.ssh_output||null, modeSaisie:c.mode_saisie||'MANUEL',
      });
    }

    const totalCriteres   = criteres.length;
    const answered        = criteres.filter(c=>c.reponse!==null).length;
    const progress        = totalCriteres>0?Math.round((answered/totalCriteres)*100):0;
    const sshCriteres     = criteres.filter(c=>c.mode_verification==='SSH').length;
    const manuelCriteres  = criteres.filter(c=>c.mode_verification!=='SSH').length;

    return res.status(200).json({
      planifId:plan.id, typeAudit:plan.type_audit,
      zone:plan.zone, equipement:plan.equipement, ligne:plan.ligne,
      auditeur:plan.auditeur, auditeurId:plan.auditeur_id,
      manager:plan.manager, managerId:plan.manager_id,
      checklistName:plan.checklist_name,
      passingThreshold:parseFloat(plan.passing_threshold)||70,
      auditId:plan.audit_id||null, auditStatut:plan.audit_statut||null,
      score:plan.score?Math.round(parseFloat(plan.score)):null,
      checksOk:plan.checks_ok||0, checksNok:plan.checks_nok||0,
      observations:plan.observations||'', startedAt:plan.started_at,
      totalCriteres, answered, progress, sshCriteres, manuelCriteres,
      categories,
      actions:actions.map(a=>({
        id:a.id, description:a.description, type:a.type, statut:a.statut,
        dateLimite:a.date_limite?new Date(a.date_limite).toISOString().slice(0,10):null,
        responsable:a.responsable, critereRef:a.critere_ref,
      })),
    });
  } catch (err) {
    console.error('[auditExec] getAuditExecution:', err);
    return res.status(500).json({ message:'Erreur interne.', detail:err.message });
  }
};

// POST: Lancer l'audit (inchangé)
const lancerAudit = async (req, res) => {
  try {
    const { planifId } = req.params;
    const [existing] = await sequelize.query(
      `SELECT id FROM audits WHERE planification_id=:planifId`,
      { replacements:{planifId}, type:QueryTypes.SELECT }
    );
    if (existing) return res.status(200).json({ message:'Audit déjà lancé.', auditId:existing.id });

    const [plan] = await sequelize.query(
      `SELECT * FROM planifications WHERE id=:planifId`,
      { replacements:{planifId}, type:QueryTypes.SELECT }
    );
    if (!plan) return res.status(404).json({ message:'Mission introuvable.' });

    const [[audit]] = await sequelize.query(
      `INSERT INTO audits (planification_id,auditeur_id,type_audit,statut,total_checks,checks_ok,checks_nok,started_at)
       VALUES (:planId,:audId,:type,'EN_COURS',0,0,0,NOW()) RETURNING id`,
      { replacements:{planId:planifId,audId:plan.auditeur_id,type:plan.type_audit}, type:QueryTypes.INSERT }
    );
    await sequelize.query(`UPDATE planifications SET statut='EN_COURS' WHERE id=:planifId`,
      { replacements:{planifId}, type:QueryTypes.UPDATE });

    return res.status(201).json({ message:'Audit lancé.', auditId:audit.id });
  } catch (err) {
    console.error('[auditExec] lancerAudit:', err);
    return res.status(500).json({ message:'Erreur interne.', detail:err.message });
  }
};

// PATCH: Sauvegarder réponse (inchangé)
const sauvegarderReponse = async (req, res) => {
  try {
    const { auditId, critereId } = req.params;
    const { reponse, commentaire='' } = req.body;
    const userId = req.user.id;

    if (!['CONFORME','NON_CONFORME','NA'].includes(reponse))
      return res.status(400).json({ message:'Réponse invalide.' });

    const [critere] = await sequelize.query(
      `SELECT coefficient FROM criteres WHERE id=:critereId`,
      { replacements:{critereId}, type:QueryTypes.SELECT }
    );
    const coeff  = parseFloat(critere?.coefficient)||1;
    const points = reponse==='CONFORME'?coeff:0;

    const [existing] = await sequelize.query(
      `SELECT id FROM resultats_audit WHERE audit_id=:auditId AND critere_id=:critereId`,
      { replacements:{auditId,critereId}, type:QueryTypes.SELECT }
    );
    if (existing) {
      await sequelize.query(
        `UPDATE resultats_audit SET reponse=:reponse,commentaire=:commentaire,points_obtenus=:points,saisi_par=:userId,checked_at=NOW() WHERE audit_id=:auditId AND critere_id=:critereId`,
        { replacements:{reponse,commentaire,points,userId,auditId,critereId}, type:QueryTypes.UPDATE }
      );
    } else {
      await sequelize.query(
        `INSERT INTO resultats_audit (audit_id,critere_id,reponse,commentaire,points_obtenus,saisi_par,checked_at) VALUES (:auditId,:critereId,:reponse,:commentaire,:points,:userId,NOW())`,
        { replacements:{auditId,critereId,reponse,commentaire,points,userId}, type:QueryTypes.INSERT }
      );
    }
    await recalcScore(auditId);
    return res.status(200).json({ message:'Réponse sauvegardée.', points });
  } catch (err) {
    console.error('[auditExec] sauvegarderReponse:', err);
    return res.status(500).json({ message:'Erreur interne.', detail:err.message });
  }
};

// POST: Ajouter action corrective — avec notification au responsable
const ajouterAction = async (req, res) => {
  try {
    const { auditId } = req.params;
    const { description, type='CORRECTIVE', responsable_id, date_limite, critere_ref } = req.body;
    if (!description) return res.status(400).json({ message:'Description requise.' });

    const [[action]] = await sequelize.query(
      `INSERT INTO actions (audit_id,responsable_id,type,description,statut,date_limite,critere_ref,created_at)
       VALUES (:auditId,:respId,:type,:desc,'OUVERTE',:deadline,:critereRef,NOW()) RETURNING id`,
      { replacements:{auditId:parseInt(auditId),respId:responsable_id?parseInt(responsable_id):null,type,desc:description,deadline:date_limite||null,critereRef:critere_ref||null}, type:QueryTypes.INSERT }
    );

    // Récupérer planifId + managerId
    const [auditInfo] = await sequelize.query(
      `SELECT a.planification_id, p.manager_id FROM audits a JOIN planifications p ON p.id=a.planification_id WHERE a.id=:auditId`,
      { replacements:{auditId}, type:QueryTypes.SELECT }
    );

    // ── Notification au responsable assigné ───────────────────
    if (responsable_id) {
      await onActionAssignee({
        actionId:      action.id,
        auditId:       parseInt(auditId),
        planifId:      auditInfo?.planification_id || null,
        responsableId: parseInt(responsable_id),
        managerId:     auditInfo?.manager_id || null,
        description,
        dateLimite:    date_limite || null,
      });
    }

    // Alerte générique dans alertes pour le manager
    await sequelize.query(
      `INSERT INTO alertes (audit_id,planification_id,user_id,type,niveau,message,source,is_lu,created_at)
       VALUES (:auditId,:planifId,:managerId,'ACTION','WARNING',:msg,'MANUEL',false,NOW())`,
      { replacements:{
          auditId:parseInt(auditId),
          planifId:auditInfo?.planification_id||null,
          managerId:auditInfo?.manager_id||null,
          msg:`Action créée : ${description.slice(0,80)}`,
        }, type:QueryTypes.INSERT }
    );

    return res.status(201).json({ message:'Action créée.', actionId:action.id });
  } catch (err) {
    console.error('[auditExec] ajouterAction:', err);
    return res.status(500).json({ message:'Erreur interne.', detail:err.message });
  }
};

// POST: Clôturer l'audit — avec notifications manager
const cloturerAudit = async (req, res) => {
  try {
    const { auditId } = req.params;
    const { observations='' } = req.body;

    const [scoreData] = await sequelize.query(`
      SELECT
        COUNT(*) FILTER (WHERE ra.reponse='CONFORME')     as ok,
        COUNT(*) FILTER (WHERE ra.reponse='NON_CONFORME') as nok,
        COUNT(*) FILTER (WHERE ra.reponse IS NOT NULL)    as total,
        COALESCE(SUM(ra.points_obtenus),0)                as points,
        COALESCE(SUM(c.coefficient),0)                    as max_points
      FROM criteres c
      JOIN audits a ON a.id=:auditId
      JOIN checklists cl ON cl.id=(SELECT checklist_id FROM planifications WHERE id=a.planification_id)
      LEFT JOIN resultats_audit ra ON ra.critere_id=c.id AND ra.audit_id=:auditId
      WHERE c.checklist_id=cl.id`,
      { replacements:{auditId}, type:QueryTypes.SELECT }
    );

    const maxPts = parseFloat(scoreData.max_points)||1;
    const pts    = parseFloat(scoreData.points)||0;
    const score  = Math.round((pts/maxPts)*100);

    await sequelize.query(`
      UPDATE audits SET statut='CLOTURE',score=:score,total_checks=:total,
        checks_ok=:ok,checks_nok=:nok,observations=:obs,completed_at=NOW()
      WHERE id=:auditId`,
      { replacements:{score,total:parseInt(scoreData.total)||0,ok:parseInt(scoreData.ok)||0,nok:parseInt(scoreData.nok)||0,obs:observations,auditId}, type:QueryTypes.UPDATE }
    );

    const nbNc = parseInt(scoreData.nok)||0;
    const [openActions] = await sequelize.query(
      `SELECT COUNT(*) as cnt FROM actions WHERE audit_id=:auditId AND statut IN ('OUVERTE','EN_COURS')`,
      { replacements:{auditId}, type:QueryTypes.SELECT }
    );
    await sequelize.query(`
      INSERT INTO rapports (audit_id,taux_conformite,nb_non_conformites,nb_actions_ouvertes,score_risque,generated_at)
      VALUES (:auditId,:taux,:nbNc,:nbAct,:risque,NOW())
      ON CONFLICT (audit_id) DO UPDATE SET taux_conformite=:taux,nb_non_conformites=:nbNc,nb_actions_ouvertes=:nbAct,generated_at=NOW()`,
      { replacements:{auditId,taux:score,nbNc,nbAct:parseInt(openActions.cnt)||0,risque:score<70?3:score<85?2:1}, type:QueryTypes.INSERT }
    );

    await sequelize.query(
      `UPDATE planifications SET statut='TERMINE' WHERE id=(SELECT planification_id FROM audits WHERE id=:auditId)`,
      { replacements:{auditId}, type:QueryTypes.UPDATE }
    );

    // ── Récupérer infos pour notifications ───────────────────
    const [auditInfo] = await sequelize.query(`
      SELECT
        a.type_audit, u.name as auditeur_nom,
        p.manager_id, p.id as planif_id, cl.passing_threshold,
        COALESCE(z.name,'N/A') as zone
      FROM audits a
      JOIN planifications p ON p.id=a.planification_id
      JOIN checklists cl    ON cl.id=p.checklist_id
      JOIN users u          ON u.id=a.auditeur_id
      LEFT JOIN equipements e ON e.id=p.equipement_id
      LEFT JOIN zones z     ON z.id=e.zone_id
      WHERE a.id=:auditId`,
      { replacements:{auditId}, type:QueryTypes.SELECT }
    );

    // ── Notification manager : audit clôturé + score faible ──
    if (auditInfo) {
      await onAuditCloture({
        auditId:         parseInt(auditId),
        planifId:        auditInfo.planif_id,
        managerId:       auditInfo.manager_id,
        auditeurNom:     auditInfo.auditeur_nom,
        score,
        passingThreshold: parseFloat(auditInfo.passing_threshold)||70,
        zone:            auditInfo.zone,
        typeAudit:       auditInfo.type_audit,
      });
    }

    return res.status(200).json({ message:`Audit clôturé. Score: ${score}%`, score });
  } catch (err) {
    console.error('[auditExec] cloturerAudit:', err);
    return res.status(500).json({ message:'Erreur interne.', detail:err.message });
  }
};

async function recalcScore(auditId) {
  try {
    const [data] = await sequelize.query(`
      SELECT
        COUNT(*) FILTER (WHERE ra.reponse='CONFORME')  as ok,
        COUNT(*) FILTER (WHERE ra.reponse='NON_CONFORME') as nok,
        COUNT(*) FILTER (WHERE ra.reponse IS NOT NULL) as total,
        COALESCE(SUM(ra.points_obtenus),0)             as points,
        COALESCE(SUM(c.coefficient),0)                 as max_points
      FROM criteres c
      JOIN audits a ON a.id=:auditId
      JOIN planifications p ON p.id=a.planification_id
      LEFT JOIN resultats_audit ra ON ra.critere_id=c.id AND ra.audit_id=:auditId
      WHERE c.checklist_id=p.checklist_id`,
      { replacements:{auditId}, type:QueryTypes.SELECT }
    );
    const score = Math.round((parseFloat(data.points)||0)/(parseFloat(data.max_points)||1)*100);
    await sequelize.query(
      `UPDATE audits SET score=:score,checks_ok=:ok,checks_nok=:nok,total_checks=:total WHERE id=:auditId`,
      { replacements:{score,ok:parseInt(data.ok)||0,nok:parseInt(data.nok)||0,total:parseInt(data.total)||0,auditId}, type:QueryTypes.UPDATE }
    );
  } catch {}
}

module.exports = { getAuditExecution, lancerAudit, sauvegarderReponse, ajouterAction, cloturerAudit };
