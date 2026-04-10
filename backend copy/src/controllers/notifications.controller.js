// src/controllers/notifications.controller.js
const sequelize      = require('../config/database');
const { QueryTypes } = require('sequelize');

function timeLabel(date) {
  const d = new Date(date);
  if (isNaN(d)) return date;
  return d.toISOString();
}

function getTitre(type, niveau) {
  const titres = {
    AUDIT_PLANIFIE:   '📅 Audit planifié',
    AUDIT_CLOTURE:    niveau === 'SUCCESS' ? '✅ Audit clôturé' : '⚠️ Score insuffisant',
    ACTION_RETARD:    '⏰ Action en retard',
    ACTION_ASSIGNEE:  '📌 Nouvelle action assignée',
    PLANIF_CREEE:     '📅 Nouvelle mission planifiée',
    RAPPEL:           '🔔 Rappel',
    ALERTE:           niveau === 'DANGER' ? '🚨 Alerte critique' : '⚠️ Alerte',
  };
  return titres[type] || '🔔 Notification';
}

const getNotifications = async (req, res) => {
  try {
    const userId   = req.user.id;
    const userRole = req.user.role;
    const notifications = [];

    // ── 1. Alertes ciblées ───────────────────
    const alertesCiblees = await sequelize.query(`
      SELECT
        al.id, al.type, al.niveau, al.message, al.source,
        al.is_lu, al.created_at, al.scheduled_for,
        al.audit_id, al.planification_id,
        p.type_audit,
        cl.name  AS checklist_name,
        COALESCE(z.name, 'N/A') AS zone
      FROM alertes al
      LEFT JOIN planifications p  ON p.id  = al.planification_id
      LEFT JOIN checklists     cl ON cl.id = p.checklist_id
      LEFT JOIN equipements    e  ON e.id  = p.equipement_id
      LEFT JOIN zones          z  ON z.id  = e.zone_id
      WHERE al.user_id = :userId
        AND al.is_lu = false
        AND (
          al.scheduled_for IS NULL
          OR al.scheduled_for <= NOW()
        )
      ORDER BY al.created_at DESC
      LIMIT 30`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );

    for (const al of alertesCiblees) {
      notifications.push({
        id:       `alerte-${al.id}`,
        alerteId: al.id,
        type:     al.type,
        niveau:   al.niveau,
        titre:    getTitre(al.type, al.niveau),
        message:  al.message,
        time:     al.scheduled_for || al.created_at,   // ← corrigé
        lu:       al.is_lu,
        planifId: al.planification_id,
        auditId:  al.audit_id,
        zone:     al.zone,
      });
    }

    // ── 2. Audits clôturés ───────────────────
    const auditFilter = ['ADMIN', 'MANAGER', 'SUPERVISEUR'].includes(userRole)
      ? `p.manager_id = :userId OR a.auditeur_id = :userId`
      : `a.auditeur_id = :userId`;

    const auditsClot = await sequelize.query(`
      SELECT
        a.id, a.type_audit, a.score, a.completed_at,
        u.name  AS auditeur,
        cl.passing_threshold,
        COALESCE(e.name, 'N/A') AS equipement,
        COALESCE(z.name, 'N/A') AS zone
      FROM audits a
      JOIN users          u   ON u.id   = a.auditeur_id
      JOIN planifications p   ON p.id   = a.planification_id
      JOIN checklists     cl  ON cl.id  = p.checklist_id
      LEFT JOIN equipements e ON e.id   = p.equipement_id
      LEFT JOIN zones       z ON z.id   = e.zone_id
      WHERE a.statut = 'CLOTURE'
        AND a.completed_at >= NOW() - INTERVAL '48 hours'
        AND (${auditFilter})
        AND NOT EXISTS (
          SELECT 1 FROM alertes al2
          WHERE al2.audit_id = a.id
            AND al2.type = 'AUDIT_CLOTURE'
            AND al2.user_id = :userId
        )
      ORDER BY a.completed_at DESC
      LIMIT 8`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );

    for (const a of auditsClot) {
      const score   = Math.round(parseFloat(a.score) || 0);
      const seuil   = parseFloat(a.passing_threshold) || 70;
      const niveau  = score >= seuil ? 'SUCCESS' : 'WARNING';

      notifications.push({
        id:      `audit-cloture-${a.id}`,
        type:    'AUDIT_CLOTURE',
        niveau,
        titre:   score >= seuil ? '✅ Audit clôturé' : '⚠️ Score insuffisant',
        message: `${a.auditeur} — ${a.zone} · ${a.type_audit} · Score : ${score}%`,
        time:    a.completed_at,
        lu:      false,
      });
    }

    // ── 3. Actions en retard ───────────────────
    const actionFilter = ['ADMIN', 'MANAGER', 'SUPERVISEUR'].includes(userRole)
      ? `act.responsable_id = :userId OR p.manager_id = :userId`
      : `act.responsable_id = :userId`;

    const actionsRetard = await sequelize.query(`
      SELECT
        act.id, act.description, act.date_limite, act.type,
        u.name AS responsable,
        COALESCE(z.name, 'N/A') AS zone
      FROM actions act
      LEFT JOIN users          u  ON u.id   = act.responsable_id
      LEFT JOIN audits         a  ON a.id   = act.audit_id
      LEFT JOIN planifications p  ON p.id   = a.planification_id
      LEFT JOIN equipements    e  ON e.id   = p.equipement_id
      LEFT JOIN zones          z  ON z.id   = e.zone_id
      WHERE act.statut IN ('OUVERTE','EN_COURS')
        AND act.date_limite < NOW()
        AND act.date_limite IS NOT NULL
        AND (${actionFilter})
        AND NOT EXISTS (
          SELECT 1 FROM alertes al2
          WHERE al2.type = 'ACTION_RETARD'
            AND al2.user_id = :userId
            AND al2.created_at >= NOW() - INTERVAL '20 hours'   -- ← corrigé
        )
      ORDER BY act.date_limite ASC
      LIMIT 6`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );

    for (const a of actionsRetard) {
      notifications.push({
        id:      `action-retard-${a.id}`,
        type:    'ACTION_RETARD',
        niveau:  'DANGER',
        titre:   '⏰ Action en retard',
        message: `${(a.description || '').slice(0, 70)}`,
        time:    a.date_limite,
        lu:      false,
      });
    }

    // ── 4. Actions assignées ───────────────────
    const actionsAssignees = await sequelize.query(`
      SELECT
        act.id, act.description, act.date_limite, act.created_at,   -- ← corrigé
        COALESCE(z.name, 'N/A') AS zone
      FROM actions act
      LEFT JOIN audits         a ON a.id  = act.audit_id
      LEFT JOIN planifications p ON p.id  = a.planification_id
      LEFT JOIN equipements    e ON e.id  = p.equipement_id
      LEFT JOIN zones          z ON z.id  = e.zone_id
      WHERE act.responsable_id = :userId
        AND act.created_at >= NOW() - INTERVAL '24 hours'           -- ← corrigé
      ORDER BY act.created_at DESC                                   -- ← corrigé
      LIMIT 5`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );

    for (const a of actionsAssignees) {
      notifications.push({
        id:      `action-new-${a.id}`,
        type:    'ACTION_ASSIGNEE',
        niveau:  'WARNING',
        titre:   '📌 Nouvelle action assignée',
        message: `${(a.description || '').slice(0, 70)} — ${a.zone}`,
        time:    a.created_at,    // ← corrigé
        lu:      false,
      });
    }

    // ── 5. Planifications ───────────────────
    if (['ADMIN', 'MANAGER', 'SUPERVISEUR'].includes(userRole)) {
      const newPlanifs = await sequelize.query(`
        SELECT
          p.id, p.type_audit, p.date_planifiee, p."createdAt",
          u_aud.name AS auditeur,
          cl.name    AS checklist_name,
          COALESCE(z.name, 'N/A') AS zone
        FROM planifications p
        JOIN users      u_aud ON u_aud.id = p.auditeur_id
        JOIN checklists cl    ON cl.id    = p.checklist_id
        LEFT JOIN equipements e ON e.id   = p.equipement_id
        LEFT JOIN zones       z ON z.id   = e.zone_id
        WHERE p.manager_id = :userId
          AND p."createdAt" >= NOW() - INTERVAL '24 hours'
        ORDER BY p."createdAt" DESC
        LIMIT 5`,
        { replacements: { userId }, type: QueryTypes.SELECT }
      );

      for (const p of newPlanifs) {
        notifications.push({
          id:      `planif-${p.id}`,
          type:    'PLANIF_CREEE',
          niveau:  'INFO',
          titre:   '📅 Nouvelle mission planifiée',
          message: `${p.auditeur} — ${p.checklist_name} — ${p.zone}`,
          time:    p.createdAt,
          lu:      false,
        });
      }
    }

    notifications.sort((a, b) => new Date(b.time) - new Date(a.time));

    return res.status(200).json({
      notifications: notifications.slice(0, 25),
    });

  } catch (err) {
    console.error('[notifications] getNotifications:', err);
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
    res.json({ message: 'OK' });
  } catch {
    res.status(500).json({ message: 'Erreur' });
  }
};

const markAllLues = async (req, res) => {
  try {
    await sequelize.query(
      `UPDATE alertes SET is_lu = true WHERE user_id = :userId`,
      { replacements: { userId: req.user.id }, type: QueryTypes.UPDATE }
    );
    res.json({ message: 'OK' });
  } catch {
    res.status(500).json({ message: 'Erreur' });
  }
};

module.exports = { getNotifications, markAlerteLue, markAllLues };