// ============================================================
//  src/controllers/notifications.controller.js  — v2
//  Modifications:
//  - Notifications J-7 (programmées) envoyées quand elles arrivent
//  - Notifications J (jour même de l'audit)
//  - Filtrées par user_id pour chaque utilisateur
// ============================================================
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

const getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const notifications = [];
    const now = new Date();

    // ── 1. Rappels J-7 et J (alertes programmées pour cet user, dont la date est passée) ──
    const rappels = await sequelize.query(
      `SELECT al.id, al.type, al.niveau, al.message, al.scheduled_for, al.is_lu,
              p.id as planif_id, p.date_planifiee, p.type_audit,
              cl.name as checklist_name,
              COALESCE(z.name,'N/A') as zone
       FROM alertes al
       LEFT JOIN planifications p ON p.id = al.planification_id
       LEFT JOIN checklists cl ON cl.id = p.checklist_id
       LEFT JOIN equipements e ON e.id = p.equipement_id
       LEFT JOIN zones z ON z.id = e.zone_id
       WHERE al.user_id = :userId
         AND al.type IN ('RAPPEL_J7','RAPPEL_JOUR')
         AND al.scheduled_for <= NOW()
         AND al.is_lu = false
       ORDER BY al.scheduled_for DESC LIMIT 10`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );

    rappels.forEach(r => {
      const isToday = r.type === 'RAPPEL_JOUR';
      notifications.push({
        id:       `rappel-${r.id}`,
        alerteId: r.id,
        type:     isToday ? 'RAPPEL_JOUR' : 'RAPPEL_J7',
        niveau:   isToday ? 'WARNING' : 'INFO',
        titre:    isToday ? `🔔 Audit aujourd'hui !` : `📅 Rappel J-7`,
        message:  r.message || `${r.checklist_name} — ${r.zone}`,
        planifId: r.planif_id,
        time:     r.scheduled_for,
        lu:       false,
      });
    });

    // ── 2. Audits complétés des 48h (missions que j'ai auditées) ──
    const auditsCompletes = await sequelize.query(
      `SELECT a.id, a.type_audit, a.score, a.completed_at,
        u.name as auditeur,
        COALESCE(e.name,'N/A') as equipement,
        COALESCE(z.name,'N/A') as zone
       FROM audits a
       JOIN users u ON u.id = a.auditeur_id
       JOIN planifications p ON p.id = a.planification_id
       LEFT JOIN equipements e ON e.id = p.equipement_id
       LEFT JOIN zones z ON z.id = e.zone_id
       WHERE a.statut = 'CLOTURE'
         AND a.completed_at >= NOW() - INTERVAL '48 hours'
         AND (a.auditeur_id = :userId OR p.manager_id = :userId)
       ORDER BY a.completed_at DESC LIMIT 5`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );

    auditsCompletes.forEach(a => {
      notifications.push({
        id:      `audit-${a.id}`,
        type:    'AUDIT',
        niveau:  a.score >= 70 ? 'SUCCESS' : 'WARNING',
        titre:   `Audit ${a.type_audit} clôturé`,
        message: `${a.auditeur} — ${a.zone} · Score : ${Math.round(a.score || 0)}%`,
        time:    a.completed_at,
        lu:      false,
      });
    });

    // ── 3. Actions en retard (que je dois traiter) ──
    const actionsRetard = await sequelize.query(
      `SELECT act.id, act.description, act.date_limite,
        u.name as responsable, COALESCE(z.name,'N/A') as zone
       FROM actions act
       LEFT JOIN users u ON u.id = act.responsable_id
       LEFT JOIN audits a ON a.id = act.audit_id
       LEFT JOIN planifications p ON p.id = a.planification_id
       LEFT JOIN equipements e ON e.id = p.equipement_id
       LEFT JOIN zones z ON z.id = e.zone_id
       WHERE act.statut IN ('OUVERTE','EN_COURS')
         AND act.date_limite < NOW()
         AND (act.responsable_id = :userId OR p.manager_id = :userId)
       ORDER BY act.date_limite ASC LIMIT 5`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );

    actionsRetard.forEach(a => {
      notifications.push({
        id:      `action-${a.id}`,
        type:    'ACTION',
        niveau:  'DANGER',
        titre:   '⏰ Action en retard',
        message: `${(a.description || '').slice(0, 70)}... — ${a.responsable}`,
        time:    a.date_limite,
        lu:      false,
      });
    });

    // ── 4. Alertes système non lues pour cet user ──
    const alertes = await sequelize.query(
      `SELECT al.id, al.type, al.niveau, al.message, al.source, al.created_at
       FROM alertes al
       WHERE al.is_lu = false
         AND al.type NOT IN ('RAPPEL_J7','RAPPEL_JOUR')
         AND (al.user_id = :userId OR al.user_id IS NULL)
       ORDER BY al.created_at DESC LIMIT 5`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );

    alertes.forEach(al => {
      notifications.push({
        id:      `alerte-${al.id}`,
        alerteId: al.id,
        type:    'ALERTE',
        niveau:  al.niveau,
        titre:   `${al.source} — ${al.type}`,
        message: al.message,
        time:    al.created_at,
        lu:      false,
      });
    });

    notifications.sort((a, b) => new Date(b.time) - new Date(a.time));

    return res.status(200).json({
      total:         notifications.length,
      nonLues:       notifications.filter(n => !n.lu).length,
      notifications: notifications.slice(0, 20),
    });
  } catch (err) {
    console.error('[notifications] error:', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

const markAlerteLue = async (req, res) => {
  try {
    const { id } = req.params;
    await sequelize.query(
      `UPDATE alertes SET is_lu = true WHERE id = :id`,
      { replacements: { id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Marquée comme lue.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// Marquer toutes comme lues pour l'user courant
const markAllLues = async (req, res) => {
  try {
    const userId = req.user.id;
    await sequelize.query(
      `UPDATE alertes SET is_lu = true WHERE user_id = :userId OR user_id IS NULL`,
      { replacements: { userId }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Toutes marquées comme lues.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

module.exports = { getNotifications, markAlerteLue, markAllLues };