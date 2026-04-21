// src/routes/actions.routes.js — v2.2 (POST IA compatible)
const express = require('express');
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');
const { getActionsStats } = require('../controllers/Actions.controller');
const { authenticateToken, requireRole } = require('./auth.routes');

const router = express.Router();

const canManage = requireRole('ADMIN', 'MANAGER');
const canAll = requireRole('ADMIN', 'MANAGER', 'AUDITEUR', 'SUPERVISEUR');

// Stats
router.get('/stats', authenticateToken, canManage, getActionsStats);

// ── GET toutes les actions avec filtres ──────────────────────
router.get('/', authenticateToken, canAll, async (req, res) => {
  try {
    const { statut, type, my, responsable_id } = req.query;
    const userId = req.user.id;
    const userRole = req.user.role;

    const rep = { userId };
    let where = `WHERE 1=1`;

    if (my === 'true' || my === true) {
      const respId = responsable_id ? parseInt(responsable_id) : userId;
      where += ` AND act.responsable_id = :myUserId`;
      rep.myUserId = respId;
    } else {
      if (userRole === 'MANAGER') {
        where += ` AND (p.manager_id = :userId OR act.created_source = 'IA')`;
      } else if (userRole === 'AUDITEUR') {
        where += ` AND (a.auditeur_id = :userId OR act.responsable_id = :userId)`;
      }
    }

    if (statut && statut !== 'ALL') { where += ` AND act.statut = :statut`; rep.statut = statut; }
    if (type   && type   !== 'ALL') { where += ` AND act.type   = :type`;   rep.type   = type;   }

    const actions = await sequelize.query(`
      SELECT
        act.id, act.description, act.type, act.statut,
        act.date_limite, act.created_at,
        act.zone_label, act.is_ignored,
        act.started_at, act.date_cloture,
        act.commentaire, act.critere_ref,
        act.created_by, act.created_source,
        COALESCE(act.photo_urls::text, '[]') AS photo_urls,
        u_resp.name  AS responsable,
        u_resp.id    AS responsable_id,
        u_crea.name  AS auditeur,
        u_crea.id    AS created_by_id,
        u_asgn.name  AS assigned_by_name,
        act.assigned_at,
        a.id         AS audit_id,
        p.type_audit,
        cl.name      AS checklist_name,
        COALESCE(act.zone_label, z.name, 'N/A') AS zone,
        COALESCE(e.name, '')                     AS equipement,
        (act.date_limite IS NOT NULL 
          AND act.date_limite::date < NOW()::date 
          AND act.statut IN ('OUVERTE','EN_COURS')) AS overdue
      FROM actions act
      LEFT JOIN users u_resp ON u_resp.id = act.responsable_id
      LEFT JOIN users u_crea ON u_crea.id = act.created_by
      LEFT JOIN users u_asgn ON u_asgn.id = act.assigned_by
      LEFT JOIN audits a         ON a.id  = act.audit_id
      LEFT JOIN planifications p ON p.id  = a.planification_id
      LEFT JOIN checklists cl    ON cl.id = p.checklist_id
      LEFT JOIN equipements e    ON e.id  = p.equipement_id
      LEFT JOIN zones z          ON z.id  = e.zone_id
      ${where}
      ORDER BY 
        act.is_ignored ASC,
        CASE act.statut 
          WHEN 'OUVERTE'   THEN 1 
          WHEN 'EN_COURS'  THEN 2 
          ELSE 3 
        END,
        overdue DESC,
        act.date_limite ASC NULLS LAST`,
      { replacements: rep, type: QueryTypes.SELECT }
    );

    return res.status(200).json({
      actions: actions.map(a => ({
        id:            a.id,
        description:   a.description,
        type:          a.type,
        statut:        a.statut,
        isIgnored:     !!a.is_ignored,
        responsable:   a.responsable   || null,
        responsableId: a.responsable_id || null,
        responsable_id: a.responsable_id || null,
        auditeur:      a.auditeur      || null,
        audit_id:      a.audit_id      || null,
        checklist_name: a.checklist_name || null,
        type_audit:    a.type_audit    || null,
        critere_ref:   a.critere_ref   || null,
        commentaire:   a.commentaire   || null,
        photoUrls: (() => {
          try { const v = a.photo_urls; return Array.isArray(v) ? v : JSON.parse(v || '[]'); }
          catch { return []; }
        })(),
        createdBy:     a.auditeur      || null,
        createdById:   a.created_by_id || null,
        createdSource: a.created_source || 'AUDIT',
        assignedBy:    a.assigned_by_name || null,
        assignedAt:    a.assigned_at  ? new Date(a.assigned_at).toISOString().slice(0, 10)  : null,
        dateLimite:    a.date_limite  ? new Date(a.date_limite).toISOString().slice(0, 10)  : null,
        date_limite:   a.date_limite  ? new Date(a.date_limite).toISOString().slice(0, 10)  : null,
        created_at:    a.created_at   ? new Date(a.created_at).toISOString().slice(0, 10)   : null,
        startedAt:     a.started_at   ? new Date(a.started_at).toISOString().slice(0, 10)   : null,
        closedAt:      a.date_cloture ? new Date(a.date_cloture).toISOString().slice(0, 10) : null,
        overdue:       !!a.overdue,
        zone:          a.zone         || 'N/A',
        equipement:    a.equipement   || '',
      })),
    });
  } catch (err) {
    console.error('[actions] GET /:', err);
    return res.status(500).json({ message: 'Erreur serveur.', detail: err.message });
  }
});

// ── POST créer action (manuelle OU depuis l'IA) ───────────────
// Body accepté depuis PropositionsIA :
//   { description, type, statut, zone, source:'IA', recommandation_id }
// Body accepté manuellement :
//   { description, type, responsable_id, date_limite, audit_id, zone_label }
router.post('/', authenticateToken, canAll, async (req, res) => {
  try {
    const {
      description,
      type              = 'CORRECTIVE',
      statut            = 'OUVERTE',
      responsable_id    = null,
      date_limite       = null,
      audit_id          = null,
      zone              = null,   // ← champ envoyé par l'IA
      zone_label        = null,   // ← champ envoyé manuellement
      source            = null,   // 'IA' | 'AUDIT' | 'TRACKER'
      recommandation_id = null,   // id recommandation IA d'origine
    } = req.body;

    if (!description?.trim()) {
      return res.status(400).json({ message: 'Description requise.' });
    }

    const createdBy     = req.user?.id || null;
    const createdSource = source || (audit_id ? 'AUDIT' : 'TRACKER');
    const resolvedZone  = zone_label || zone || null; // priorité au zone_label manuel

    const [result] = await sequelize.query(
      `INSERT INTO actions(
         description, type, statut,
         responsable_id, date_limite,
         audit_id, zone_label,
         created_by, created_source,
         recommandation_ia_id,
         created_at
       ) VALUES(
         :desc, :type, :statut,
         :resp, :dl,
         :auditId, :zone,
         :createdBy, :source,
         :recommandationId,
         NOW()
       ) RETURNING id`,
      {
        replacements: {
          desc:             description.trim(),
          type,
          statut,
          resp:             responsable_id,
          dl:               date_limite,
          auditId:          audit_id,
          zone:             resolvedZone,
          createdBy,
          source:           createdSource,
          recommandationId: recommandation_id,
        },
        type: QueryTypes.INSERT,
      }
    );

    return res.status(201).json({
      message: 'Action créée avec succès.',
      id: result[0]?.id,
    });
  } catch (err) {
    console.error('[actions] POST /:', err);
    return res.status(500).json({ message: 'Erreur lors de la création.', detail: err.message });
  }
});

// ── PATCH modifier ────────────────────────────────────────────
router.patch('/:id', authenticateToken, canAll, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;
    const { statut, description, type, date_limite } = req.body;

    if (userRole === 'AUDITEUR') {
      const [action] = await sequelize.query(
        `SELECT act.created_by, act.responsable_id, a.auditeur_id
         FROM actions act LEFT JOIN audits a ON a.id = act.audit_id WHERE act.id = :id`,
        { replacements: { id }, type: QueryTypes.SELECT }
      );
      if (!action) return res.status(404).json({ message: 'Action introuvable.' });
      if (action.auditeur_id !== userId && action.responsable_id !== userId && action.created_by !== userId) {
        return res.status(403).json({ message: 'Accès refusé.' });
      }
    }

    const updates = [];
    const rep = { id };
    if (statut      !== undefined) { updates.push(`statut      = :statut`); rep.statut      = statut; }
    if (description !== undefined) { updates.push(`description = :description`);            rep.description = description; }
    if (type        !== undefined) { updates.push(`type        = :type`);      rep.type        = type; }
    if (date_limite !== undefined) { updates.push(`date_limite = :date_limite`);            rep.date_limite = date_limite || null; }

    if (statut === 'EN_COURS') updates.push(`started_at = NOW(), date_cloture = NULL`);
    if (statut === 'CLOTUREE') updates.push(`date_cloture = NOW()`);
    if (statut === 'OUVERTE')  updates.push(`date_cloture = NULL, started_at = NULL`);

    if (updates.length === 0) return res.status(400).json({ message: 'Aucune donnée à mettre à jour.' });

    await sequelize.query(
      `UPDATE actions SET ${updates.join(', ')} WHERE id = :id`,
      { replacements: rep, type: QueryTypes.UPDATE }
    );

    return res.status(200).json({ message: 'Action mise à jour.' });
  } catch (err) {
    console.error('[actions] PATCH /:id:', err);
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH changer le statut ───────────────────────────────────
router.patch('/:id/statut', authenticateToken, canAll, async (req, res) => {
  try {
    const { statut } = req.body;
    const allowed = ['OUVERTE', 'EN_COURS', 'CLOTUREE'];
    if (!allowed.includes(statut)) return res.status(400).json({ message: 'Statut invalide.' });

    let extra = '';
    if (statut === 'EN_COURS') extra = `, started_at = NOW(), date_cloture = NULL`;
    if (statut === 'CLOTUREE') extra = `, date_cloture = NOW()`;
    if (statut === 'OUVERTE')  extra = `, date_cloture = NULL, started_at = NULL`;

    await sequelize.query(
      `UPDATE actions SET statut = :statut${extra} WHERE id = :id`,
      { replacements: { statut, id: req.params.id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: `Statut mis à jour → ${statut}` });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PUT affecter / modifier (manager/admin) ──────────────────
router.put('/:id', authenticateToken, canManage, async (req, res) => {
  try {
    const { description, type, responsable_id, date_limite, zone_label, commentaire } = req.body;
    const assignedBy = req.user?.id || null;

    await sequelize.query(
      `UPDATE actions
       SET description    = :desc,
           type           = :type,
           responsable_id = :resp,
           date_limite    = :dl,
           zone_label     = :zone,
           commentaire    = COALESCE(:commentaire, commentaire),
           assigned_by    = :assignedBy,
           assigned_at    = NOW()
       WHERE id = :id`,
      { replacements: { desc: description, type: type || 'CORRECTIVE', resp: responsable_id || null, dl: date_limite || null, zone: zone_label || null, commentaire: commentaire || null, assignedBy, id: req.params.id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Action mise à jour.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH ignorer ─────────────────────────────────────────────
router.patch('/:id/ignorer', authenticateToken, canManage, async (req, res) => {
  try {
    await sequelize.query(
      `UPDATE actions SET is_ignored = TRUE, ignored_at = NOW(), ignored_by = :ignoredBy WHERE id = :id`,
      { replacements: { ignoredBy: req.user?.id || null, id: req.params.id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Action ignorée.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH réactiver ───────────────────────────────────────────
router.patch('/:id/reactiver', authenticateToken, canManage, async (req, res) => {
  try {
    await sequelize.query(
      `UPDATE actions SET is_ignored = FALSE, ignored_at = NULL, ignored_by = NULL WHERE id = :id`,
      { replacements: { id: req.params.id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Action réactivée.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH commentaire ─────────────────────────────────────────
router.patch('/:id/commentaire', authenticateToken, canAll, async (req, res) => {
  try {
    const { commentaire } = req.body;
    await sequelize.query(
      `UPDATE actions SET commentaire = :commentaire WHERE id = :id`,
      { replacements: { commentaire: commentaire || null, id: req.params.id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Commentaire mis à jour.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH photos ──────────────────────────────────────────────
router.patch('/:id/photos', authenticateToken, canAll, async (req, res) => {
  try {
    const { urls } = req.body;
    if (!Array.isArray(urls)) return res.status(400).json({ message: 'urls doit être un tableau.' });
    await sequelize.query(
      `UPDATE actions SET photo_urls = :urls::jsonb WHERE id = :id`,
      { replacements: { urls: JSON.stringify(urls), id: req.params.id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Photos mises à jour.', urls });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH refuser ─────────────────────────────────────────────
router.patch('/:id/refuser', authenticateToken, canAll, async (req, res) => {
  try {
    const { raison } = req.body;
    const actionId = req.params.id;
    const userId = req.user?.id;

    if (!raison?.trim()) return res.status(400).json({ message: 'Une raison est requise pour refuser une action.' });

    const [action] = await sequelize.query(
      `SELECT id, description, responsable_id, statut, audit_id FROM actions WHERE id = :id`,
      { replacements: { id: actionId }, type: QueryTypes.SELECT }
    );
    if (!action) return res.status(404).json({ message: 'Action introuvable.' });
    if (req.user.role === 'AUDITEUR' && action.responsable_id !== userId) {
      return res.status(403).json({ message: 'Vous ne pouvez refuser que vos propres actions.' });
    }
    if (['CLOTUREE', 'REFUSEE'].includes(action.statut)) {
      return res.status(400).json({ message: `Impossible de refuser une action déjà ${action.statut}.` });
    }

    await sequelize.query(
      `UPDATE actions SET statut = 'REFUSEE', refusal_reason = :raison, refused_at = NOW(), refused_by = :userId WHERE id = :id`,
      { replacements: { raison: raison.trim(), userId, id: actionId }, type: QueryTypes.UPDATE }
    );

    const shortDesc = (action.description || '').slice(0, 70);
    const userName  = req.user?.name || `Auditeur #${userId}`;
    const message   = `🚫 Action refusée par ${userName} : "${shortDesc}" — Raison : "${raison.trim()}"`;

    let managerId = null;
    if (action.audit_id) {
      const [planif] = await sequelize.query(
        `SELECT p.manager_id FROM audits a JOIN planifications p ON p.id = a.planification_id WHERE a.id = :auditId`,
        { replacements: { auditId: action.audit_id }, type: QueryTypes.SELECT }
      );
      managerId = planif?.manager_id || null;
    }
    if (managerId) {
      await sequelize.query(
        `INSERT INTO alertes (user_id, audit_id, type, niveau, message, source, is_lu, created_at)
         VALUES (:managerId, :auditId, 'ACTION_REFUSEE', 'DANGER', :message, 'SYSTEME', false, NOW())`,
        { replacements: { managerId, auditId: action.audit_id || null, message }, type: QueryTypes.INSERT }
      );
    }

    return res.status(200).json({ message: 'Action refusée. Manager notifié.' });
  } catch (err) {
    console.error('[actions] refuser:', err);
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH rouvrir ─────────────────────────────────────────────
router.patch('/:id/rouvrir', authenticateToken, canManage, async (req, res) => {
  try {
    const { responsable_id, date_limite } = req.body;

    await sequelize.query(
      `UPDATE actions
       SET statut         = 'OUVERTE',
           refusal_reason = NULL, refused_at = NULL, refused_by = NULL,
           responsable_id = COALESCE(:respId, responsable_id),
           date_limite    = COALESCE(:dl::date, date_limite),
           assigned_by    = :assignedBy, assigned_at = NOW()
       WHERE id = :id`,
      { replacements: { respId: responsable_id || null, dl: date_limite || null, assignedBy: req.user?.id || null, id: req.params.id }, type: QueryTypes.UPDATE }
    );

    if (responsable_id) {
      const [action] = await sequelize.query(
        `SELECT description FROM actions WHERE id = :id`,
        { replacements: { id: req.params.id }, type: QueryTypes.SELECT }
      );
      await sequelize.query(
        `INSERT INTO alertes (user_id, type, niveau, message, source, is_lu, created_at)
         VALUES (:userId, 'ACTION_ASSIGNEE', 'WARNING', :message, 'SYSTEME', false, NOW())`,
        { replacements: { userId: responsable_id, message: `📌 Action réaffectée : "${(action?.description || '').slice(0, 70)}" — Veuillez la traiter.` }, type: QueryTypes.INSERT }
      );
    }

    return res.status(200).json({ message: 'Action rouverte avec succès.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── DELETE ────────────────────────────────────────────────────
router.delete('/:id', authenticateToken, canAll, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    if (userRole === 'AUDITEUR') {
      const [action] = await sequelize.query(
        `SELECT act.created_by, act.statut, a.auditeur_id FROM actions act LEFT JOIN audits a ON a.id = act.audit_id WHERE act.id = :id`,
        { replacements: { id }, type: QueryTypes.SELECT }
      );
      if (!action) return res.status(404).json({ message: 'Action introuvable.' });
      if (action.auditeur_id !== userId && action.created_by !== userId) return res.status(403).json({ message: 'Accès refusé.' });
      if (action.statut !== 'OUVERTE') return res.status(400).json({ message: 'Seules les actions OUVERTES peuvent être supprimées.' });
    }

    await sequelize.query(`DELETE FROM actions WHERE id = :id`, { replacements: { id }, type: QueryTypes.DELETE });
    return res.status(200).json({ message: 'Action supprimée.' });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

module.exports = router;