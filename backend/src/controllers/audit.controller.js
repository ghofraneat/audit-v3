// src/controllers/audit.controller.js
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

// ══════════════════════════════════════════════════════════════
// 1. Démarrer l'audit
//    ✅ CORRIGÉ :
//    - Accepte ssh_host + ssh_user depuis le body (QR scan)
//    - Met à jour equipements.ssh_host si fourni
//    - Retourne has_ssh pour que le frontend lance ssh-run-all auto
// ══════════════════════════════════════════════════════════════
const demarrerAudit = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { planification_id, ssh_host, ssh_user } = req.body;
    const auditeur_id = req.user.id;

    // Récupérer la planification + infos équipement SSH
    const [planif] = await sequelize.query(
      `SELECT p.checklist_id, p.type_audit, p.equipement_id,
              COALESCE(e.ssh_host, e.ip_address) AS eq_ssh_host,
              e.ssh_user AS eq_ssh_user
       FROM planifications p
       LEFT JOIN equipements e ON e.id = p.equipement_id
       WHERE p.id = :id`,
      { replacements: { id: planification_id }, type: QueryTypes.SELECT, transaction: t }
    );

    if (!planif) {
      await t.rollback();
      return res.status(404).json({ message: 'Planification introuvable' });
    }

    // Vérifier si un audit EN_COURS existe déjà pour cette planification
    const [existing] = await sequelize.query(
      `SELECT id FROM audits WHERE planification_id = :planifId AND statut = 'EN_COURS'`,
      { replacements: { planifId: planification_id }, type: QueryTypes.SELECT, transaction: t }
    );
    if (existing) {
      await t.rollback();
      return res.status(200).json({
        message: 'Audit déjà en cours',
        audit_id: existing.id,
        already_started: true,
        has_ssh: false,
      });
    }

    // ✅ Mettre à jour ssh_host sur l'équipement si fourni via QR scan
    const finalSshHost = ssh_host || planif.eq_ssh_host || null;
    const finalSshUser = ssh_user || planif.eq_ssh_user || 'auditeur';

    if (ssh_host && planif.equipement_id) {
      await sequelize.query(
        `UPDATE equipements
         SET ssh_host = :sshHost, ssh_user = :sshUser, "updatedAt" = NOW()
         WHERE id = :id`,
        {
          replacements: { sshHost: ssh_host, sshUser: finalSshUser, id: planif.equipement_id },
          type: QueryTypes.UPDATE,
          transaction: t,
        }
      );
    }

    // Créer l'audit
    const [[audit]] = await sequelize.query(
      `INSERT INTO audits (planification_id, auditeur_id, type_audit, statut, started_at, "createdAt", "updatedAt")
       VALUES (:planifId, :auditeurId, :type, 'EN_COURS', NOW(), NOW(), NOW())
       RETURNING id`,
      {
        replacements: {
          planifId:   planification_id,
          auditeurId: auditeur_id,
          type:       planif.type_audit,
        },
        type: QueryTypes.INSERT,
        transaction: t,
      }
    );
    const auditId = audit.id;

    // Mettre à jour le statut de la planification
    await sequelize.query(
      `UPDATE planifications SET statut = 'EN_COURS', "updatedAt" = NOW() WHERE id = :id`,
      { replacements: { id: planification_id }, type: QueryTypes.UPDATE, transaction: t }
    );

    // Initialiser les résultats pour chaque critère
    await sequelize.query(
      `INSERT INTO resultats_audit (audit_id, critere_id, reponse, points_obtenus, "createdAt", "updatedAt")
       SELECT :auditId, id, 'NA', 0, NOW(), NOW()
       FROM criteres
       WHERE checklist_id = :checklistId
       ON CONFLICT (audit_id, critere_id) DO NOTHING`,
      {
        replacements: { auditId, checklistId: planif.checklist_id },
        type: QueryTypes.INSERT,
        transaction: t,
      }
    );

    // Vérifier s'il y a des critères SSH
    const criteresSSH = await sequelize.query(
      `SELECT COUNT(*) AS nb
       FROM criteres
       WHERE checklist_id = :checklistId
         AND ssh_command IS NOT NULL AND ssh_command != ''
         AND mode_verification = 'SSH'`,
      { replacements: { checklistId: planif.checklist_id }, type: QueryTypes.SELECT, transaction: t }
    );
    const hasSSH = parseInt(criteresSSH[0]?.nb || '0') > 0;

    await t.commit();

    return res.status(201).json({
      message:    'Audit démarré',
      audit_id:   auditId,
      has_ssh:    hasSSH,           // ✅ Le frontend sait qu'il doit lancer ssh-run-all
      ssh_host:   finalSshHost,     // ✅ IP à utiliser pour SSH
      ssh_user:   finalSshUser,
    });

  } catch (err) {
    await t.rollback();
    console.error('[demarrerAudit]', err);
    return res.status(500).json({ message: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
// 2. Récupérer les lignes de l'audit
// ══════════════════════════════════════════════════════════════
const getLignesAudit = async (req, res) => {
  try {
    const { audit_id } = req.params;
    const lignes = await sequelize.query(
      `SELECT
        ra.id              AS resultat_id,
        c.categorie,
        c.libelle          AS action,
        c.coefficient,
        c.mode_verification,
        c.ssh_command,
        c.ssh_expected,
        ra.reponse,
        ra.commentaire,
        ra.ssh_output,
        ra.mode_saisie
       FROM resultats_audit ra
       JOIN criteres c ON c.id = ra.critere_id
       WHERE ra.audit_id = :audit_id
       ORDER BY c.ordre`,
      { replacements: { audit_id }, type: QueryTypes.SELECT }
    );
    return res.json(lignes);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
// 3. Valider une ligne
// ══════════════════════════════════════════════════════════════
const validerLigne = async (req, res) => {
  try {
    const { resultat_id, reponse, commentaire } = req.body;

    await sequelize.query(
      `UPDATE resultats_audit
       SET reponse = :reponse, commentaire = :commentaire, "updatedAt" = NOW()
       WHERE id = :resultat_id`,
      { replacements: { resultat_id, reponse, commentaire }, type: QueryTypes.UPDATE }
    );

    return res.json({ message: 'Ligne mise à jour' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { demarrerAudit, getLignesAudit, validerLigne };