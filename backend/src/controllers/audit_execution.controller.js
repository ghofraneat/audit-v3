// src/controllers/audit_execution.controller.js

const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');
const { onAuditCloture, onActionAssignee } = require('../services/notification.service');

// ====================== GET AUDIT EXECUTION ======================
const getAuditExecution = async (req, res) => {
  try {
    const { planifId } = req.params;

    const [plan] = await sequelize.query(`
      SELECT p.id, p.type_audit, p.date_planifiee, p.statut as plan_statut,
        cl.id as checklist_id, cl.name as checklist_name, cl.passing_threshold,
        COALESCE(z.name,'N/A') as zone,
        COALESCE(e.name,'N/A') as equipement,
        COALESCE(e.identifier,'') as ligne,
        e.ssh_host, e.ssh_user, e.ssh_port,
        u_aud.name as auditeur, u_aud.id as auditeur_id,
        u_mgr.name as manager, u_mgr.id as manager_id,
        a.id as audit_id, a.statut as audit_statut,
        a.score, a.checks_ok, a.checks_nok, a.observations, a.started_at
      FROM planifications p
      JOIN checklists cl ON cl.id = p.checklist_id
      JOIN users u_aud ON u_aud.id = p.auditeur_id
      JOIN users u_mgr ON u_mgr.id = p.manager_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      LEFT JOIN audits a ON a.planification_id = p.id
      WHERE p.id = :planifId`,
      { replacements: { planifId }, type: QueryTypes.SELECT }
    );

    if (!plan) return res.status(404).json({ message: 'Mission introuvable.' });

    const criteres = await sequelize.query(`
      SELECT 
        c.id, c.libelle, c.categorie, c.type, c.criticite,
        c.coefficient, c.ordre, c.instruction,
        c.mode_verification, c.ssh_command, c.ssh_expected,
        ra.id as resultat_id, ra.reponse, ra.commentaire, ra.points_obtenus,
        ra.ssh_output, ra.mode_saisie,
        u_saisi.id   AS auteur_id,
        u_saisi.name AS auteur_nom,
        (SELECT COUNT(*) FROM actions act 
         WHERE act.audit_id = :auditId 
           AND act.description ILIKE '%' || LEFT(c.libelle, 30) || '%') as nb_actions
      FROM criteres c
      LEFT JOIN resultats_audit ra ON ra.critere_id = c.id AND ra.audit_id = :auditId
      LEFT JOIN users u_saisi ON u_saisi.id = ra.saisi_par
      WHERE c.checklist_id = :checklistId
      ORDER BY c.categorie, c.ordre`,
      { replacements: { checklistId: plan.checklist_id, auditId: plan.audit_id || 0 }, type: QueryTypes.SELECT }
    );

    const actions = plan.audit_id ? await sequelize.query(`
      SELECT act.id, act.description, act.type, act.statut,
             act.date_limite, u.name as responsable, act.critere_ref
      FROM actions act
      LEFT JOIN users u ON u.id = act.responsable_id
      WHERE act.audit_id = :auditId 
      ORDER BY act.created_at`,
      { replacements: { auditId: plan.audit_id }, type: QueryTypes.SELECT }
    ) : [];

    const categories = {};
    for (const c of criteres) {
      const cat = c.categorie || 'General';
      if (!categories[cat]) categories[cat] = [];
      categories[cat].push({
        id: c.id,
        libelle: c.libelle,
        categorie: cat,
        criticite: c.criticite,
        coefficient: parseFloat(c.coefficient) || 1,
        instruction: c.instruction,
        resultatId: c.resultat_id || null,
        reponse: c.reponse || null,
        commentaire: c.commentaire || '',
        pointsObtenus: c.points_obtenus,
        nbActions: parseInt(c.nb_actions) || 0,
        modeVerification: c.mode_verification || 'MANUEL',
        sshCommand: c.ssh_command || null,
        sshExpected: c.ssh_expected || null,
        sshOutput: c.ssh_output || null,
        modeSaisie: c.mode_saisie || 'MANUEL',
        auteurId: c.auteur_id || null,
        auteurNom: c.auteur_nom || null,
        photoUrls: [],
      });
    }

    const totalCriteres = criteres.length;
    const answered = criteres.filter(c => c.reponse !== null).length;
    const progress = totalCriteres > 0 ? Math.round((answered / totalCriteres) * 100) : 0;
    const sshCriteres = criteres.filter(c => c.mode_verification === 'SSH').length;
    const manuelCriteres = criteres.filter(c => c.mode_verification !== 'SSH').length;

    return res.status(200).json({
      planifId: plan.id,
      typeAudit: plan.type_audit,
      zone: plan.zone,
      equipement: plan.equipement,
      ligne: plan.ligne,
      sshHost: plan.ssh_host || null,
      sshUser: plan.ssh_user || null,
      sshPort: plan.ssh_port || 22,
      auditeur: plan.auditeur,
      auditeurId: plan.auditeur_id,
      manager: plan.manager,
      managerId: plan.manager_id,
      checklistName: plan.checklist_name,
      passingThreshold: parseFloat(plan.passing_threshold) || 70,
      auditId: plan.audit_id || null,
      auditStatut: plan.audit_statut || null,
      score: plan.score ? Math.round(parseFloat(plan.score)) : null,
      checksOk: plan.checks_ok || 0,
      checksNok: plan.checks_nok || 0,
      observations: plan.observations || '',
      startedAt: plan.started_at,
      totalCriteres,
      answered,
      progress,
      sshCriteres,
      manuelCriteres,
      categories,
      actions: actions.map(a => ({
        id: a.id,
        description: a.description,
        type: a.type,
        statut: a.statut,
        dateLimite: a.date_limite ? new Date(a.date_limite).toISOString().slice(0, 10) : null,
        responsable: a.responsable,
        critereRef: a.critere_ref,
      })),
    });
  } catch (err) {
    console.error('[auditExec] getAuditExecution:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ====================== POST: Lancer l'audit ======================
// ✅ CORRECTIONS :
//   1. Crée les resultats_audit pour chaque critère → SSH peut les trouver
//   2. Accepte ssh_host/ssh_user depuis le body (QR scan)
//   3. Met à jour equipements.ssh_host si fourni
//   4. Retourne has_ssh pour que le frontend lance ssh-run-all auto
const lancerAudit = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { planifId } = req.params;
    const { ssh_host, ssh_user, ssh_password } = req.body;

    // Vérifier si audit déjà lancé
    const [existing] = await sequelize.query(
      `SELECT id FROM audits WHERE planification_id = :planifId`,
      { replacements: { planifId }, type: QueryTypes.SELECT, transaction: t }
    );
    if (existing) {
      await t.rollback();
      return res.status(200).json({ message: 'Audit deja lance.', auditId: existing.id, has_ssh: false });
    }

    // Récupérer la planification + infos équipement
    const [plan] = await sequelize.query(`
      SELECT p.*,
             e.id AS equipement_id,
             COALESCE(e.ssh_host, e.ip_address) AS eq_ssh_host,
             e.ssh_user AS eq_ssh_user
      FROM planifications p
      LEFT JOIN equipements e ON e.id = p.equipement_id
      WHERE p.id = :planifId`,
      { replacements: { planifId }, type: QueryTypes.SELECT, transaction: t }
    );
    if (!plan) {
      await t.rollback();
      return res.status(404).json({ message: 'Mission introuvable.' });
    }

    // ✅ Mettre à jour ssh_host sur l'équipement si fourni via QR scan
    const finalSshHost = ssh_host || plan.eq_ssh_host || null;
    const finalSshUser = ssh_user || plan.eq_ssh_user || 'auditeur';

    if (ssh_host && plan.equipement_id) {
      await sequelize.query(
        `UPDATE equipements
         SET ssh_host = :sshHost, ssh_user = :sshUser, "updatedAt" = NOW()
         WHERE id = :id`,
        {
          replacements: { sshHost: ssh_host, sshUser: finalSshUser, id: plan.equipement_id },
          type: QueryTypes.UPDATE,
          transaction: t,
        }
      );
    }

    // Créer l'audit
    const [[audit]] = await sequelize.query(
      `INSERT INTO audits (planification_id, auditeur_id, type_audit, statut, total_checks, checks_ok, checks_nok, started_at)
       VALUES (:planId, :audId, :type, 'EN_COURS', 0, 0, 0, NOW()) RETURNING id`,
      {
        replacements: { planId: planifId, audId: plan.auditeur_id, type: plan.type_audit },
        type: QueryTypes.INSERT,
        transaction: t,
      }
    );
    const auditId = audit.id;

    // ✅ CRUCIAL : Initialiser resultats_audit pour chaque critère
    // Sans ça, runSSHCritere retourne 404 "Critère introuvable"
    await sequelize.query(`
      INSERT INTO resultats_audit (audit_id, critere_id, reponse, points_obtenus, mode_saisie)
      SELECT :auditId, c.id, 'NA', 0, 'MANUEL'
      FROM criteres c
      WHERE c.checklist_id = :checklistId
        AND NOT EXISTS (
          SELECT 1 FROM resultats_audit ra2
          WHERE ra2.audit_id = :auditId AND ra2.critere_id = c.id
        )`,
      {
        replacements: { auditId, checklistId: plan.checklist_id },
        type: QueryTypes.INSERT,
        transaction: t,
      }
    );

    // Mettre à jour statut planification
    await sequelize.query(
      `UPDATE planifications SET statut = 'EN_COURS', "updatedAt" = NOW() WHERE id = :planifId`,
      { replacements: { planifId }, type: QueryTypes.UPDATE, transaction: t }
    );

    // Vérifier s'il y a des critères SSH
    const [sshCount] = await sequelize.query(`
      SELECT COUNT(*) AS nb FROM criteres
      WHERE checklist_id = :checklistId
        AND mode_verification = 'SSH'
        AND ssh_command IS NOT NULL AND ssh_command != ''`,
      { replacements: { checklistId: plan.checklist_id }, type: QueryTypes.SELECT, transaction: t }
    );
    const hasSSH = parseInt(sshCount?.nb || '0') > 0;

    await t.commit();

    console.log(`[lancerAudit] Audit ${auditId} lancé — planif ${planifId} — SSH: ${hasSSH} — host: ${finalSshHost}`);

    return res.status(201).json({
      message:  'Audit lance avec succes.',
      auditId,
      has_ssh:  hasSSH,
      ssh_host: finalSshHost,
      ssh_user: finalSshUser,
    });

  } catch (err) {
    await t.rollback();
    console.error('[auditExec] lancerAudit:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ====================== PATCH: Sauvegarder reponse ======================
const sauvegarderReponse = async (req, res) => {
  try {
    const { auditId, critereId } = req.params;
    const { valeur, reponse, commentaire = '' } = req.body;
    const userId = req.user?.id;

    if (!userId) return res.status(401).json({ message: 'Utilisateur non authentifie.' });

    const finalReponse = valeur || reponse;
    if (!finalReponse) return res.status(400).json({ message: 'Reponse requise.' });

    if (!['CONFORME', 'NON_CONFORME', 'NA', 'N/A'].includes(finalReponse)) {
      return res.status(400).json({ message: 'Reponse invalide.' });
    }

    const normalizedReponse = finalReponse === 'N/A' ? 'NA' : finalReponse;

    const [critere] = await sequelize.query(
      `SELECT coefficient FROM criteres WHERE id = :critereId`,
      { replacements: { critereId }, type: QueryTypes.SELECT }
    );

    const coeff = parseFloat(critere?.coefficient) || 1;
    const points = normalizedReponse === 'CONFORME' ? coeff : 0;

    const [existing] = await sequelize.query(
      `SELECT id FROM resultats_audit WHERE audit_id = :auditId AND critere_id = :critereId`,
      { replacements: { auditId, critereId }, type: QueryTypes.SELECT }
    );

    if (existing) {
      await sequelize.query(
        `UPDATE resultats_audit 
         SET reponse = :reponse, commentaire = :commentaire, points_obtenus = :points,
             saisi_par = :userId, checked_at = NOW(), "updatedAt" = NOW()
         WHERE audit_id = :auditId AND critere_id = :critereId`,
        { replacements: { reponse: normalizedReponse, commentaire, points, userId, auditId, critereId }, type: QueryTypes.UPDATE }
      );
    } else {
      await sequelize.query(
        `INSERT INTO resultats_audit 
         (audit_id, critere_id, reponse, commentaire, points_obtenus, saisi_par, checked_at, mode_saisie) 
         VALUES (:auditId, :critereId, :reponse, :commentaire, :points, :userId, NOW(), 'MANUEL')`,
        { replacements: { auditId, critereId, reponse: normalizedReponse, commentaire, points, userId }, type: QueryTypes.INSERT }
      );
    }

    await recalcScore(auditId);

    return res.status(200).json({ 
      message: 'Reponse sauvegardee avec succes.', 
      reponse: normalizedReponse, 
      points,
    });

  } catch (err) {
    console.error('[auditExec] sauvegarderReponse:', err);
    return res.status(500).json({ message: 'Erreur lors de la sauvegarde de la reponse.', detail: err.message });
  }
};

// ====================== POST: Ajouter action corrective ======================
const ajouterAction = async (req, res) => {
  try {
    const { auditId } = req.params;
    const { description, type = 'CORRECTIVE', responsable_id, date_limite, critere_ref } = req.body;

    if (!description?.trim()) return res.status(400).json({ message: 'Description requise.' });

    const [[action]] = await sequelize.query(
      `INSERT INTO actions (audit_id, responsable_id, type, description, statut, date_limite, critere_ref)
       VALUES (:auditId, :respId, :type, :desc, 'OUVERTE', :deadline, :critereRef) RETURNING id`,
      {
        replacements: {
          auditId: parseInt(auditId),
          respId: responsable_id ? parseInt(responsable_id) : null,
          type,
          desc: description.trim(),
          deadline: date_limite || null,
          critereRef: critere_ref || null,
        },
        type: QueryTypes.INSERT,
      }
    );

    const [auditInfo] = await sequelize.query(
      `SELECT a.planification_id, p.manager_id FROM audits a 
       JOIN planifications p ON p.id = a.planification_id WHERE a.id = :auditId`,
      { replacements: { auditId }, type: QueryTypes.SELECT }
    );

    if (responsable_id) {
      await onActionAssignee({
        actionId: action.id,
        auditId: parseInt(auditId),
        planifId: auditInfo?.planification_id || null,
        responsableId: parseInt(responsable_id),
        managerId: auditInfo?.manager_id || null,
        description,
        dateLimite: date_limite || null,
      });
    }

    await sequelize.query(
      `INSERT INTO alertes (audit_id, planification_id, user_id, type, niveau, message, source, is_lu, created_at)
       VALUES (:auditId, :planifId, :managerId, 'ACTION', 'WARNING', :msg, 'MANUEL', false, NOW())`,
      {
        replacements: {
          auditId: parseInt(auditId),
          planifId: auditInfo?.planification_id || null,
          managerId: auditInfo?.manager_id || null,
          msg: `Action creee : ${description.slice(0, 80)}`,
        },
        type: QueryTypes.INSERT,
      }
    );

    return res.status(201).json({ message: 'Action creee avec succes.', actionId: action.id });
  } catch (err) {
    console.error('[auditExec] ajouterAction:', err);
    return res.status(500).json({ message: "Erreur lors de la creation de l'action.", detail: err.message });
  }
};

// ====================== POST: Cloturer l'audit ======================
const cloturerAudit = async (req, res) => {
  try {
    const { auditId } = req.params;
    const { observations = '' } = req.body;

    const [scoreData] = await sequelize.query(`
      SELECT
        COUNT(*) FILTER (WHERE ra.reponse='CONFORME') as ok,
        COUNT(*) FILTER (WHERE ra.reponse='NON_CONFORME') as nok,
        COUNT(*) FILTER (WHERE ra.reponse IS NOT NULL AND ra.reponse != 'NA') as total,
        COALESCE(SUM(ra.points_obtenus),0) as points,
        COALESCE(SUM(c.coefficient),0) as max_points
      FROM criteres c
      JOIN audits a ON a.id = :auditId
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN resultats_audit ra ON ra.critere_id = c.id AND ra.audit_id = :auditId
      WHERE c.checklist_id = p.checklist_id`,
      { replacements: { auditId }, type: QueryTypes.SELECT }
    );

    const maxPts = parseFloat(scoreData.max_points) || 1;
    const pts = parseFloat(scoreData.points) || 0;
    const score = Math.round((pts / maxPts) * 100);

    await sequelize.query(`
      UPDATE audits 
      SET statut = 'CLOTURE', score = :score, total_checks = :total,
          checks_ok = :ok, checks_nok = :nok, observations = :obs, 
          completed_at = NOW()
      WHERE id = :auditId`,
      {
        replacements: {
          score,
          total: parseInt(scoreData.total) || 0,
          ok: parseInt(scoreData.ok) || 0,
          nok: parseInt(scoreData.nok) || 0,
          obs: observations,
          auditId,
        },
        type: QueryTypes.UPDATE,
      }
    );

    return res.status(200).json({ message: `Audit cloture. Score: ${score}%`, score });
  } catch (err) {
    console.error('[auditExec] cloturerAudit:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ====================== Recalcul score ======================
async function recalcScore(auditId) {
  try {
    const [data] = await sequelize.query(`
      SELECT
        COUNT(*) FILTER (WHERE ra.reponse='CONFORME') as ok,
        COUNT(*) FILTER (WHERE ra.reponse='NON_CONFORME') as nok,
        COUNT(*) FILTER (WHERE ra.reponse IS NOT NULL AND ra.reponse != 'NA') as total,
        COALESCE(SUM(ra.points_obtenus),0) as points,
        COALESCE(SUM(c.coefficient),0) as max_points
      FROM criteres c
      JOIN audits a ON a.id = :auditId
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN resultats_audit ra ON ra.critere_id = c.id AND ra.audit_id = :auditId
      WHERE c.checklist_id = p.checklist_id`,
      { replacements: { auditId }, type: QueryTypes.SELECT }
    );

    const score = Math.round(((parseFloat(data.points) || 0) / (parseFloat(data.max_points) || 1)) * 100);

    await sequelize.query(
      `UPDATE audits 
       SET score = :score, checks_ok = :ok, checks_nok = :nok, total_checks = :total
       WHERE id = :auditId`,
      {
        replacements: {
          score,
          ok: parseInt(data.ok) || 0,
          nok: parseInt(data.nok) || 0,
          total: parseInt(data.total) || 0,
          auditId,
        },
        type: QueryTypes.UPDATE,
      }
    );
  } catch (err) {
    console.error('[auditExec] recalcScore:', err);
  }
}

// ══════════════════════════════════════════════════════════════
//  HELPER SSH
// ══════════════════════════════════════════════════════════════
async function execSSH({ host, username, password, privateKeyPath, port = 22, command, timeoutMs = 10000 }) {
  const { NodeSSH } = require('node-ssh');
  const ssh = new NodeSSH();

  const connectConfig = { host, username, port: parseInt(port) || 22, readyTimeout: timeoutMs };
  if (password)            connectConfig.password       = password;
  else if (privateKeyPath) connectConfig.privateKeyPath = privateKeyPath;
  else                     connectConfig.password       = '';

  await ssh.connect(connectConfig);
  const result = await ssh.execCommand(command, { execOptions: { pty: false } });
  ssh.dispose();

  return {
    stdout:   (result.stdout || '').trim(),
    stderr:   (result.stderr || '').trim(),
    exitCode: result.code ?? 0,
  };
}

// Résoudre config SSH : priorité body (QR) > équipement BDD
async function resolveSshConfig(auditId, bodyHost, bodyUser, bodyPassword) {
  if (bodyHost) {
    return { host: bodyHost, username: bodyUser || 'auditeur', password: bodyPassword || null, port: 22 };
  }
  const [row] = await sequelize.query(`
    SELECT e.ssh_host, e.ssh_user, e.ssh_port, e.ssh_key_path, e.ip_address
    FROM audits a
    JOIN planifications p ON p.id = a.planification_id
    JOIN equipements e ON e.id = p.equipement_id
    WHERE a.id = :auditId`,
    { replacements: { auditId }, type: QueryTypes.SELECT }
  );
  const host = row?.ssh_host || row?.ip_address;
  if (!host) return null;
  return { host, username: row.ssh_user || 'auditeur', port: row.ssh_port || 22, privateKeyPath: row.ssh_key_path || null, password: null };
}

// Sauvegarder résultat SSH
async function saveSSHResult({ auditId, critereId, output, conforme, userId, sshExpected }) {
  const reponse = conforme ? 'CONFORME' : 'NON_CONFORME';
  const [critere] = await sequelize.query(
    `SELECT coefficient FROM criteres WHERE id = :critereId`,
    { replacements: { critereId }, type: QueryTypes.SELECT }
  );
  const points = conforme ? (parseFloat(critere?.coefficient) || 1) : 0;

  const [existing] = await sequelize.query(
    `SELECT id FROM resultats_audit WHERE audit_id = :auditId AND critere_id = :critereId`,
    { replacements: { auditId, critereId }, type: QueryTypes.SELECT }
  );

  if (existing) {
    await sequelize.query(
      `UPDATE resultats_audit
       SET reponse=:reponse, ssh_output=:ssh_output, points_obtenus=:points,
           mode_saisie='SSH', saisi_par=:userId, checked_at=NOW(), "updatedAt"=NOW()
       WHERE audit_id=:auditId AND critere_id=:critereId`,
      { replacements: { reponse, ssh_output: output, points, userId: userId || null, auditId, critereId }, type: QueryTypes.UPDATE }
    );
  } else {
    await sequelize.query(
      `INSERT INTO resultats_audit (audit_id, critere_id, reponse, ssh_output, points_obtenus, mode_saisie, saisi_par, checked_at)
       VALUES (:auditId, :critereId, :reponse, :ssh_output, :points, 'SSH', :userId, NOW())`,
      { replacements: { auditId, critereId, reponse, ssh_output: output, points, userId: userId || null }, type: QueryTypes.INSERT }
    );
  }
  await recalcScore(auditId);
}

// ══════════════════════════════════════════════════════════════
//  POST /ssh/test
// ══════════════════════════════════════════════════════════════
const testSSH = async (req, res) => {
  const { host, username, password, port = 22 } = req.body;
  if (!host) return res.status(400).json({ message: 'host requis.' });

  const start = Date.now();
  try {
    const result = await execSSH({ host, username: username || 'auditeur', password, port, command: 'echo "SSH_OK"', timeoutMs: 8000 });
    const elapsed = Date.now() - start;
    const success = result.stdout.includes('SSH_OK') || result.exitCode === 0;
    return res.status(200).json({ success, output: result.stdout || result.stderr || 'Connexion etablie', elapsed, exitCode: result.exitCode });
  } catch (err) {
    return res.status(200).json({ success: false, output: err.message || 'Connexion SSH impossible', elapsed: Date.now() - start, exitCode: -1 });
  }
};

// ══════════════════════════════════════════════════════════════
//  POST /planification/audit/:auditId/critere/:critereId/ssh-run
// ══════════════════════════════════════════════════════════════
const runSSHCritere = async (req, res) => {
  const { auditId, critereId } = req.params;
  const { host, username, password } = req.body;
  const userId = req.user?.id;

  try {
    const [critere] = await sequelize.query(
      `SELECT id, libelle, ssh_command, ssh_expected, coefficient FROM criteres WHERE id = :critereId`,
      { replacements: { critereId }, type: QueryTypes.SELECT }
    );
    if (!critere?.ssh_command) {
      return res.status(400).json({ message: "Ce critere n'a pas de commande SSH configuree." });
    }

    const sshConf = await resolveSshConfig(auditId, host, username, password);
    if (!sshConf) {
      return res.status(503).json({
        message: "Aucune configuration SSH disponible. Scannez le QR de la machine.",
        mode_degrade: true,
      });
    }

    const start = Date.now();
    let output, exitCode, success;
    try {
      const result = await execSSH({ ...sshConf, command: critere.ssh_command, timeoutMs: 15000 });
      output   = result.stdout || result.stderr || '';
      exitCode = result.exitCode;
      success  = true;
    } catch (sshErr) {
      return res.status(503).json({ message: `Connexion SSH impossible : ${sshErr.message}`, mode_degrade: true });
    }

    const elapsed = Date.now() - start;

    let conforme = null, autoReponse = null, matched = null;
    if (success && critere.ssh_expected) {
      matched     = output.trim().toLowerCase().includes(critere.ssh_expected.trim().toLowerCase());
      conforme    = matched;
      autoReponse = conforme ? 'CONFORME' : 'NON_CONFORME';
    } else if (success && exitCode === 0) {
      conforme    = true;
      autoReponse = 'CONFORME';
      matched     = true;
    }

    if (autoReponse !== null) {
      await saveSSHResult({ auditId, critereId, output, conforme, userId, sshExpected: critere.ssh_expected });
    }

    return res.status(200).json({
      success, output, exitCode, elapsed,
      autoReponse, matched,
      sshExpected: critere.ssh_expected || null,
      error: null,
    });

  } catch (err) {
    console.error('[auditExec] runSSHCritere:', err);
    return res.status(500).json({ message: 'Erreur SSH.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
//  POST /planification/audit/:auditId/ssh-run-all
// ══════════════════════════════════════════════════════════════
const runSSHAll = async (req, res) => {
  const { auditId } = req.params;
  const { host, username, password } = req.body;
  const userId = req.user?.id;

  try {
    const criteres = await sequelize.query(`
      SELECT c.id, c.libelle, c.ssh_command, c.ssh_expected, c.coefficient
      FROM criteres c
      JOIN audits a ON a.id = :auditId
      JOIN planifications p ON p.id = a.planification_id
      WHERE c.checklist_id = p.checklist_id
        AND c.mode_verification = 'SSH'
        AND c.ssh_command IS NOT NULL AND c.ssh_command != ''
      ORDER BY c.categorie, c.ordre`,
      { replacements: { auditId }, type: QueryTypes.SELECT }
    );

    if (criteres.length === 0) {
      return res.status(200).json({ message: 'Aucun critere SSH a executer.', total: 0, ok: 0, nok: 0, errors: 0, resultats: [] });
    }

    const sshConf = await resolveSshConfig(auditId, host, username, password);
    if (!sshConf) {
      return res.status(503).json({
        message: "Aucune configuration SSH disponible. Scannez le QR de la machine.",
        mode_degrade: true,
      });
    }

    const resultats = [];
    let ok = 0, nok = 0, errors = 0;

    for (const critere of criteres) {
      let output, exitCode, conforme, autoReponse, errorMsg;
      const start = Date.now();

      try {
        const result = await execSSH({ ...sshConf, command: critere.ssh_command, timeoutMs: 12000 });
        output   = result.stdout || result.stderr || '';
        exitCode = result.exitCode;

        if (critere.ssh_expected) {
          conforme = output.trim().toLowerCase().includes(critere.ssh_expected.trim().toLowerCase());
        } else {
          conforme = exitCode === 0;
        }
        autoReponse = conforme ? 'CONFORME' : 'NON_CONFORME';
        conforme ? ok++ : nok++;

        await saveSSHResult({ auditId, critereId: critere.id, output, conforme, userId, sshExpected: critere.ssh_expected });

      } catch (sshErr) {
        output      = sshErr.message || 'Erreur SSH';
        exitCode    = -1;
        conforme    = false;
        autoReponse = 'NON_CONFORME';
        errorMsg    = sshErr.message;
        errors++;
        nok++;
        try { await saveSSHResult({ auditId, critereId: critere.id, output, conforme: false, userId, sshExpected: critere.ssh_expected }); } catch {}
      }

      resultats.push({
        critereId:   critere.id,
        libelle:     critere.libelle,
        sshCommand:  critere.ssh_command,
        sshExpected: critere.ssh_expected,
        output,
        exitCode,
        conforme,
        autoReponse,
        elapsed:     Date.now() - start,
        error:       errorMsg || null,
      });
    }

    return res.status(200).json({
      message: `SSH execute sur ${criteres.length} criteres`,
      total: criteres.length,
      ok, nok, errors,
      resultats,
    });

  } catch (err) {
    console.error('[auditExec] runSSHAll:', err);
    return res.status(500).json({ message: 'Erreur SSH globale.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
//  EXPORTS
// ══════════════════════════════════════════════════════════════
module.exports = {
  getAuditExecution,
  lancerAudit,
  sauvegarderReponse,
  ajouterAction,
  cloturerAudit,
  testSSH,
  runSSHCritere,
  runSSHAll,
};