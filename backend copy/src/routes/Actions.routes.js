// src/routes/actions.routes.js
const express    = require('express');
const sequelize  = require('../config/database');
const { QueryTypes } = require('sequelize');
const { getActionsStats } = require('../controllers/Actions.controller');
const { authenticateToken, requireRole } = require('../routes/auth.routes');

const router = express.Router();
const canManage = requireRole('ADMIN','MANAGER');
const canAll = requireRole('ADMIN','MANAGER','AUDITEUR','SUPERVISEUR');

// Stats
router.get('/stats', authenticateToken, canManage, getActionsStats);

// ── GET toutes les actions avec filtres ──────────────────────
router.get('/', authenticateToken, canAll, async (req, res) => {
  try {
    const { statut, type } = req.query;
    const userId   = req.user.id;
    const userRole = req.user.role;

    const rep = { userId };
    let where = `WHERE 1=1`;

    // ✅ FILTRE PAR RÔLE
    // created_by est NULL en base → on remonte via l'audit pour trouver l'auditeur
    if (userRole === 'MANAGER') {
      where += ` AND p.manager_id = :userId`;
    } else if (userRole === 'AUDITEUR') {
      // Filtre via l'auditeur de l'audit OU le responsable_id assigné
      // (created_by est NULL donc on utilise a.auditeur_id)
      where += ` AND (a.auditeur_id = :userId OR act.responsable_id = :userId)`;
    }
    // ADMIN : pas de filtre

    if (statut && statut !== 'ALL') { where += ` AND act.statut = :statut`; rep.statut = statut; }
    if (type   && type   !== 'ALL') { where += ` AND act.type   = :type`;   rep.type   = type;   }

    const actions = await sequelize.query(`
      SELECT
        act.id, act.description, act.type, act.statut,
        act.date_limite, act.created_at,
        act.zone_label,
        act.is_ignored,
        act.started_at, act.date_cloture,
        act.commentaire,
        act.critere_ref,
        act.created_by,
        COALESCE(array_to_json(act.photo_urls)::text, '[]') AS photo_urls,
        u_resp.name  AS responsable,
        u_resp.id    AS responsable_id,
        u_crea.name  AS auditeur,
        u_crea.id    AS created_by_id,
        act.created_source,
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
        CASE act.statut WHEN 'OUVERTE' THEN 1 WHEN 'EN_COURS' THEN 2 ELSE 3 END,
        overdue DESC,
        act.date_limite ASC NULLS LAST`,
      { replacements: rep, type: QueryTypes.SELECT }
    );

    return res.status(200).json({
      actions: actions.map(a => ({
        id:                  a.id,
        description:         a.description,
        type:                a.type,
        statut:              a.statut,
        isIgnored:           !!a.is_ignored,
        responsable:         a.responsable     || null,
        responsable_id:      a.responsable_id  || null,
        auditeur:            a.auditeur        || null,
        audit_id:            a.audit_id        || null,
        checklist_name:      a.checklist_name  || null,
        type_audit:          a.type_audit      || null,
        critere_ref:         a.critere_ref     || null,
        commentaire_manager: a.commentaire     || null,
        photoUrls:     (() => { try { const v = a.photo_urls; return Array.isArray(v) ? v : JSON.parse(v || '[]'); } catch { return []; } })(),
        createdBy:           a.auditeur        || null,
        createdById:         a.created_by_id   || null,
        createdSource:       a.created_source  || 'AUDIT',
        assignedBy:          a.assigned_by_name || null,
        assignedAt:    a.assigned_at  ? new Date(a.assigned_at).toISOString().slice(0,10)  : null,
        date_limite:   a.date_limite  ? new Date(a.date_limite).toISOString().slice(0,10)  : null,
        created_at:    a.created_at   ? new Date(a.created_at).toISOString().slice(0,10)   : null,
        startedAt:     a.started_at   ? new Date(a.started_at).toISOString().slice(0,10)   : null,
        closedAt:      a.date_cloture ? new Date(a.date_cloture).toISOString().slice(0,10) : null,
        overdue:             !!a.overdue,
        zone:                a.zone       || 'N/A',
        equipement:          a.equipement || '',
      })),
    });
  } catch(err) {
    console.error('[actions] GET /:', err);
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── POST créer action standalone ─────────────────────────────
router.post('/', authenticateToken, canAll, async (req, res) => {
  try {
    const { description, type, responsable_id, date_limite, audit_id, zone } = req.body;
    if (!description?.trim()) return res.status(400).json({ message: 'Description requise.' });
    const createdBy = req.user?.id || null;
    const source    = audit_id ? 'AUDIT' : 'TRACKER';
    const [rows] = await sequelize.query(
      `INSERT INTO actions(
         description, type, statut,
         responsable_id, date_limite, audit_id,
         zone_label, created_by, created_source, created_at
       ) VALUES(
         :desc, :type::action_type, 'OUVERTE'::action_status,
         :resp, :dl, :auditId,
         :zone, :createdBy, :source, NOW()
       ) RETURNING id`,
      { replacements: { desc:description, type:type||'CORRECTIVE', resp:responsable_id||null,
          dl:date_limite||null, auditId:audit_id||null, zone:zone||null, createdBy, source },
        type: QueryTypes.INSERT }
    );
    return res.status(201).json({ message: 'Action créée.', id: rows[0]?.id });
  } catch(err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH modifier (auditeur sur ses propres actions) ────────
router.patch('/:id', authenticateToken, canAll, async (req, res) => {
  try {
    const { id }   = req.params;
    const userId   = req.user.id;
    const userRole = req.user.role;
    const { statut, description, type, date_limite } = req.body;

    // Vérifier accès pour l'auditeur
    if (userRole === 'AUDITEUR') {
      const [action] = await sequelize.query(
        `SELECT act.created_by, act.responsable_id, a.auditeur_id
         FROM actions act
         LEFT JOIN audits a ON a.id = act.audit_id
         WHERE act.id = :id`,
        { replacements: { id }, type: QueryTypes.SELECT }
      );
      if (!action) return res.status(404).json({ message: 'Action introuvable.' });
      if (action.auditeur_id !== userId && action.responsable_id !== userId && action.created_by !== userId) {
        return res.status(403).json({ message: 'Accès refusé.' });
      }
    }

    const updates = [];
    const rep = { id };
    if (statut      !== undefined) { updates.push(`statut = :statut::action_status`); rep.statut      = statut; }
    if (description !== undefined) { updates.push(`description = :description`);      rep.description = description; }
    if (type        !== undefined) { updates.push(`type = :type::action_type`);       rep.type        = type; }
    if (date_limite !== undefined) { updates.push(`date_limite = :date_limite`);      rep.date_limite = date_limite || null; }

    if (statut === 'EN_COURS') updates.push(`started_at = NOW(), date_cloture = NULL`);
    if (statut === 'CLOTUREE') updates.push(`date_cloture = NOW()`);
    if (statut === 'OUVERTE')  updates.push(`date_cloture = NULL, started_at = NULL`);

    if (updates.length === 0) return res.status(400).json({ message: 'Aucune donnée.' });

    await sequelize.query(
      `UPDATE actions SET ${updates.join(', ')} WHERE id = :id`,
      { replacements: rep, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Action mise à jour.' });
  } catch(err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH changer le statut (manager/admin) ──────────────────
router.patch('/:id/statut', authenticateToken, canManage, async (req, res) => {
  try {
    const { statut } = req.body;
    const allowed = ['OUVERTE','EN_COURS','CLOTUREE'];
    if (!allowed.includes(statut)) return res.status(400).json({ message: 'Statut invalide.' });
    let extra = '';
    if (statut === 'EN_COURS') extra = `, started_at = NOW(), date_cloture = NULL`;
    if (statut === 'CLOTUREE') extra = `, date_cloture = NOW()`;
    if (statut === 'OUVERTE')  extra = `, date_cloture = NULL, started_at = NULL`;
    await sequelize.query(
      `UPDATE actions SET statut = :statut::action_status${extra} WHERE id = :id`,
      { replacements: { statut, id: req.params.id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: `Statut → ${statut}` });
  } catch(err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PUT affecter / modifier (manager/admin) ──────────────────
router.put('/:id', authenticateToken, canManage, async (req, res) => {
  try {
    const { description, type, responsable_id, date_limite, zone, commentaire } = req.body;
    const assignedBy = req.user?.id || null;
    await sequelize.query(
      `UPDATE actions
       SET description    = :desc,
           type           = :type::action_type,
           responsable_id = :resp,
           date_limite    = :dl,
           zone_label     = :zone,
           commentaire    = COALESCE(:commentaire, commentaire),
           assigned_by    = :assignedBy,
           assigned_at    = NOW()
       WHERE id = :id`,
      { replacements: { desc:description, type:type||'CORRECTIVE', resp:responsable_id||null,
          dl:date_limite||null, zone:zone||null, commentaire:commentaire||null, assignedBy, id:req.params.id },
        type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Action mise à jour.' });
  } catch(err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH ignorer ─────────────────────────────────────────────
router.patch('/:id/ignorer', authenticateToken, canManage, async (req, res) => {
  try {
    await sequelize.query(
      `UPDATE actions SET is_ignored=TRUE, ignored_at=NOW(), ignored_by=:ignoredBy WHERE id=:id`,
      { replacements: { ignoredBy: req.user?.id||null, id: req.params.id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Action ignorée.' });
  } catch(err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── PATCH réactiver ───────────────────────────────────────────
router.patch('/:id/reactiver', authenticateToken, canManage, async (req, res) => {
  try {
    await sequelize.query(
      `UPDATE actions SET is_ignored=FALSE, ignored_at=NULL, ignored_by=NULL WHERE id=:id`,
      { replacements: { id: req.params.id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Action réactivée.' });
  } catch(err) {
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
  } catch(err) {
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
  } catch(err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

// ── DELETE ────────────────────────────────────────────────────
router.delete('/:id', authenticateToken, canAll, async (req, res) => {
  try {
    const { id }   = req.params;
    const userId   = req.user.id;
    const userRole = req.user.role;

    if (userRole === 'AUDITEUR') {
      const [action] = await sequelize.query(
        `SELECT act.created_by, act.statut, a.auditeur_id
         FROM actions act
         LEFT JOIN audits a ON a.id = act.audit_id
         WHERE act.id = :id`,
        { replacements: { id }, type: QueryTypes.SELECT }
      );
      if (!action) return res.status(404).json({ message: 'Action introuvable.' });
      if (action.auditeur_id !== userId && action.created_by !== userId) {
        return res.status(403).json({ message: 'Accès refusé.' });
      }
      if (action.statut !== 'OUVERTE') {
        return res.status(400).json({ message: 'Seules les actions OUVERTES peuvent être supprimées.' });
      }
    }

    await sequelize.query(`DELETE FROM actions WHERE id=:id`,
      { replacements: { id }, type: QueryTypes.DELETE });
    return res.status(200).json({ message: 'Supprimé.' });
  } catch(err) {
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
});

module.exports = router;