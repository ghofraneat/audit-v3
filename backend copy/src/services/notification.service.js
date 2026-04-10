// src/services/notification.service.js
// ══════════════════════════════════════════════════════════════
//  Service centralisé de création de notifications
//  Utilisé par tous les controllers pour créer des alertes
//  ciblées par rôle et par utilisateur
// ══════════════════════════════════════════════════════════════
const sequelize      = require('../config/database');
const { QueryTypes } = require('sequelize');

/**
 * Créer une alerte dans la table `alertes`
 * @param {Object} opts
 * @param {number|null}  opts.userId         - user_id ciblé (null = broadcast)
 * @param {number|null}  opts.auditId        - audit_id lié (optionnel)
 * @param {number|null}  opts.planifId       - planification_id lié (optionnel)
 * @param {string}       opts.type           - type d'alerte (voir TYPE_*)
 * @param {string}       opts.niveau         - INFO | WARNING | DANGER | SUCCESS | CRITIQUE
 * @param {string}       opts.message        - texte de la notification
 * @param {string}       opts.source         - SYSTEME | MANUEL | IA
 * @param {Date|null}    opts.scheduledFor   - date future pour rappels programmés
 * @param {Object|null}  opts.transaction    - transaction Sequelize optionnelle
 */
async function createNotif({
  userId       = null,
  auditId      = null,
  planifId     = null,
  type,
  niveau       = 'INFO',
  message,
  source       = 'SYSTEME',
  scheduledFor = null,
  transaction  = null,
}) {
  try {
    const opts = { type: QueryTypes.INSERT };
    if (transaction) opts.transaction = transaction;

    await sequelize.query(
      `INSERT INTO alertes
         (user_id, audit_id, planification_id, type, niveau, message, source, is_lu, scheduled_for, created_at)
       VALUES
         (:userId, :auditId, :planifId, :type, :niveau, :message, :source, false, :scheduledFor, NOW())`,
      {
        replacements: {
          userId:       userId       ?? null,
          auditId:      auditId      ?? null,
          planifId:     planifId     ?? null,
          type,
          niveau,
          message,
          source,
          scheduledFor: scheduledFor ?? null,
        },
        ...opts,
      }
    );
  } catch (err) {
    // Ne pas faire échouer la requête principale si la notif échoue
    console.error('[notif.service] createNotif error:', err.message);
  }
}

/**
 * Récupérer tous les managers actifs
 */
async function getManagers() {
  return sequelize.query(
    `SELECT id FROM users WHERE role IN ('MANAGER','ADMIN') AND is_active = true`,
    { type: QueryTypes.SELECT }
  );
}

/**
 * Récupérer le manager d'une planification
 */
async function getManagerOfPlanif(planifId) {
  const [p] = await sequelize.query(
    `SELECT manager_id FROM planifications WHERE id = :planifId`,
    { replacements: { planifId }, type: QueryTypes.SELECT }
  );
  return p?.manager_id || null;
}

/**
 * Récupérer le manager d'un audit
 */
async function getManagerOfAudit(auditId) {
  const [a] = await sequelize.query(
    `SELECT p.manager_id
     FROM audits a JOIN planifications p ON p.id = a.planification_id
     WHERE a.id = :auditId`,
    { replacements: { auditId }, type: QueryTypes.SELECT }
  );
  return a?.manager_id || null;
}

// ══════════════════════════════════════════════════════════════
//  ÉVÉNEMENTS MÉTIER
// ══════════════════════════════════════════════════════════════

/**
 * 1. Nouvelle planification créée
 *    → Auditeur assigné (rappels J-7 + J)
 *    → Manager (confirmation)
 */
async function onPlanifCreee({ planifId, auditeurId, managerId, datePlanifiee, checklistName, zone, transaction }) {
  const dateAudit = new Date(datePlanifiee);
  const label     = `${checklistName} — ${zone || 'N/A'}`;

  // ── Rappel J-7 pour l'auditeur ──
  const dateJ7 = new Date(dateAudit);
  dateJ7.setDate(dateJ7.getDate() - 7);
  await createNotif({
    userId: auditeurId, planifId,
    type: 'RAPPEL_J7', niveau: 'INFO',
    message: `📅 Rappel J-7 : Audit "${label}" prévu le ${dateAudit.toLocaleDateString('fr-FR')}`,
    scheduledFor: dateJ7, transaction,
  });

  // ── Rappel jour J (8h00) pour l'auditeur ──
  const dateJ = new Date(dateAudit);
  dateJ.setHours(8, 0, 0, 0);
  await createNotif({
    userId: auditeurId, planifId,
    type: 'RAPPEL_JOUR', niveau: 'WARNING',
    message: `🔔 Aujourd'hui : Audit "${label}" à réaliser — Bonne chance !`,
    scheduledFor: dateJ, transaction,
  });

  // ── Confirmation pour le manager ──
  if (managerId && managerId !== auditeurId) {
    await createNotif({
      userId: managerId, planifId,
      type: 'PLANIF_CREEE', niveau: 'SUCCESS',
      message: `✅ Mission planifiée : "${label}" le ${dateAudit.toLocaleDateString('fr-FR')}`,
      transaction,
    });
  }
}

/**
 * 2. Audit clôturé
 *    → Manager de la mission
 *    → Alerte score faible si score < seuil
 */
async function onAuditCloture({ auditId, planifId, managerId, auditeurNom, score, passingThreshold = 70, zone, typeAudit }) {
  const label = `${typeAudit} — ${zone || 'N/A'}`;

  // Notif manager : audit clôturé
  if (managerId) {
    const niveau = score >= passingThreshold ? 'SUCCESS' : 'WARNING';
    await createNotif({
      userId: managerId, auditId, planifId,
      type: 'AUDIT_CLOTURE', niveau,
      message: `Audit clôturé par ${auditeurNom} · ${label} · Score : ${score}%`,
    });

    // Alerte score faible
    if (score < passingThreshold) {
      await createNotif({
        userId: managerId, auditId, planifId,
        type: 'SCORE_FAIBLE', niveau: 'DANGER',
        message: `⚠️ Score insuffisant (${score}% < ${passingThreshold}%) — ${label} par ${auditeurNom}`,
      });
    }
  }

  // Notif broadcast si score critique (< 50%)
  if (score < 50) {
    const managers = await getManagers();
    for (const m of managers) {
      if (m.id === managerId) continue; // déjà notifié
      await createNotif({
        userId: m.id, auditId, planifId,
        type: 'SCORE_CRITIQUE', niveau: 'CRITIQUE',
        message: `🚨 Score critique (${score}%) sur audit "${label}" par ${auditeurNom}`,
      });
    }
  }
}

/**
 * 3. Action assignée à un responsable
 *    → Responsable ciblé
 *    → Manager si différent
 */
async function onActionAssignee({ actionId, auditId, planifId, responsableId, managerId, description, dateLimite }) {
  const shortDesc = (description || '').slice(0, 80);
  const deadline  = dateLimite
    ? new Date(dateLimite).toLocaleDateString('fr-FR')
    : 'Sans échéance';

  // Notif responsable
  if (responsableId) {
    await createNotif({
      userId: responsableId, auditId, planifId,
      type: 'ACTION_ASSIGNEE', niveau: 'WARNING',
      message: `📌 Action assignée : "${shortDesc}" — Échéance : ${deadline}`,
    });
  }
}

/**
 * 4. Action en retard (appelée par un cron ou lors du chargement)
 *    → Responsable + Manager
 */
async function onActionEnRetard({ actionId, auditId, responsableId, managerId, description, dateLimite }) {
  const shortDesc = (description || '').slice(0, 70);
  const deadline  = dateLimite
    ? new Date(dateLimite).toLocaleDateString('fr-FR')
    : '?';

  if (responsableId) {
    await createNotif({
      userId: responsableId, auditId,
      type: 'ACTION_RETARD', niveau: 'DANGER',
      message: `⏰ Action en retard depuis le ${deadline} : "${shortDesc}"`,
    });
  }

  if (managerId && managerId !== responsableId) {
    await createNotif({
      userId: managerId, auditId,
      type: 'ACTION_RETARD', niveau: 'DANGER',
      message: `⏰ Action en retard (responsable assigné) : "${shortDesc}" — Échéance : ${deadline}`,
    });
  }
}

/**
 * 5. Échec SSH
 *    → Manager de la mission
 */
async function onSSHEchec({ auditId, planifId, critereLibelle, host, erreur }) {
  const managerId = planifId
    ? await getManagerOfPlanif(planifId)
    : await getManagerOfAudit(auditId);

  if (managerId) {
    await createNotif({
      userId: managerId, auditId, planifId,
      type: 'SSH_ECHEC', niveau: 'DANGER',
      message: `🔴 Échec SSH sur "${critereLibelle}" (${host}) : ${(erreur || '').slice(0, 100)}`,
      source: 'SYSTEME',
    });
  }

  // Broadcast à tous les managers si erreur critique
  const managers = await getManagers();
  for (const m of managers) {
    if (m.id === managerId) continue;
    await createNotif({
      userId: m.id, auditId, planifId,
      type: 'SSH_ECHEC', niveau: 'DANGER',
      message: `🔴 Échec SSH sur "${critereLibelle}" (${host}) : ${(erreur || '').slice(0, 100)}`,
      source: 'SYSTEME',
    });
  }
}

/**
 * 6. Résultat SSH non conforme automatique
 *    → Manager de la mission
 */
async function onSSHNonConforme({ auditId, planifId, critereLibelle, output }) {
  const managerId = planifId
    ? await getManagerOfPlanif(planifId)
    : await getManagerOfAudit(auditId);

  if (managerId) {
    await createNotif({
      userId: managerId, auditId, planifId,
      type: 'SSH_NON_CONFORME', niveau: 'WARNING',
      message: `⚠️ Critère SSH non conforme : "${critereLibelle}" — Résultat : ${(output || '').slice(0, 80)}`,
      source: 'SYSTEME',
    });
  }
}

/**
 * 7. Nouvel utilisateur créé
 *    → L'utilisateur lui-même (bienvenue)
 */
async function onUserCreer({ userId, name, role }) {
  await createNotif({
    userId,
    type: 'BIENVENUE', niveau: 'SUCCESS',
    message: `🎉 Bienvenue ${name} ! Votre compte ${role} a été créé sur AuditPro360.`,
  });
}

/**
 * 8. Vérification des actions en retard (à appeler depuis un cron)
 *    Scan toutes les actions en retard non encore notifiées aujourd'hui
 */
async function checkActionsEnRetard() {
  try {
    const actionsRetard = await sequelize.query(
      `SELECT act.id, act.description, act.date_limite,
              act.audit_id, act.responsable_id,
              p.manager_id,
              -- Vérifier qu'on n'a pas déjà notifié aujourd'hui
              NOT EXISTS (
                SELECT 1 FROM alertes al
                WHERE al.type = 'ACTION_RETARD'
                  AND (al.audit_id = act.audit_id OR al.user_id = act.responsable_id)
                  AND al.created_at >= NOW() - INTERVAL '20 hours'
              ) AS should_notify
       FROM actions act
       LEFT JOIN audits a      ON a.id = act.audit_id
       LEFT JOIN planifications p ON p.id = a.planification_id
       WHERE act.statut IN ('OUVERTE','EN_COURS')
         AND act.date_limite < NOW()
         AND act.date_limite IS NOT NULL`,
      { type: QueryTypes.SELECT }
    );

    for (const action of actionsRetard) {
      if (!action.should_notify) continue;
      await onActionEnRetard({
        actionId:      action.id,
        auditId:       action.audit_id,
        responsableId: action.responsable_id,
        managerId:     action.manager_id,
        description:   action.description,
        dateLimite:    action.date_limite,
      });
    }

    console.log(`[notif.service] checkActionsEnRetard: ${actionsRetard.filter(a=>a.should_notify).length} action(s) notifiées`);
  } catch (err) {
    console.error('[notif.service] checkActionsEnRetard error:', err.message);
  }
}

module.exports = {
  createNotif,
  getManagers,
  getManagerOfPlanif,
  getManagerOfAudit,
  // Events
  onPlanifCreee,
  onAuditCloture,
  onActionAssignee,
  onActionEnRetard,
  onSSHEchec,
  onSSHNonConforme,
  onUserCreer,
  checkActionsEnRetard,
};
