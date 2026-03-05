// src/routes/actions.routes.js
const express    = require('express');
const sequelize  = require('../config/database');
const { QueryTypes } = require('sequelize');
const { getActionsStats } = require('../controllers/Actions.controller');
const { authenticateToken, requireRole } = require('./auth.routes');

const router = express.Router();
const canManage = requireRole('ADMIN','MANAGER');
const canAll    = requireRole('ADMIN','MANAGER','AUDITEUR');

// Stats (existant)
router.get('/stats', authenticateToken, canManage, getActionsStats);

// ── GET toutes les actions avec filtres ──────────────────────
// GET /api/actions?statut=OUVERTE&type=CORRECTIVE
router.get('/', authenticateToken, canAll, async (req, res) => {
  try {
    const { statut, type } = req.query;
    let where = `WHERE 1=1`;
    const rep  = {};
    if (statut && statut !== 'ALL') { where += ` AND act.statut = :statut`; rep.statut = statut; }
    if (type   && type !== 'ALL')   { where += ` AND act.type = :type`;     rep.type   = type;   }

    const actions = await sequelize.query(`
      SELECT act.id, act.description, act.type, act.statut,
             act.date_limite, act.created_at,
             u.name  as responsable, u.id as responsable_id,
             p.type_audit, COALESCE(z.name,'N/A') as zone,
             COALESCE(e.name,'') as equipement,
             act.date_limite::date < NOW()::date
               AND act.statut IN ('OUVERTE','EN_COURS') as overdue
      FROM actions act
      LEFT JOIN users u  ON u.id  = act.responsable_id
      LEFT JOIN audits a ON a.id  = act.audit_id
      LEFT JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN equipements e    ON e.id = p.equipement_id
      LEFT JOIN zones z          ON z.id = e.zone_id
      ${where}
      ORDER BY
        CASE act.statut WHEN 'OUVERTE' THEN 1 WHEN 'EN_COURS' THEN 2 ELSE 3 END,
        overdue DESC, act.date_limite ASC NULLS LAST`,
      { replacements: rep, type: QueryTypes.SELECT }
    );
    return res.status(200).json({ actions });
  } catch(err) {
    return res.status(500).json({ message:'Erreur.', detail:err.message });
  }
});

// ── POST créer action standalone ─────────────────────────────
router.post('/', authenticateToken, canAll, async (req, res) => {
  try {
    const { description, type, responsable_id, date_limite, audit_id } = req.body;
    if (!description?.trim()) return res.status(400).json({ message:'Description requise.' });
    const [rows] = await sequelize.query(
      `INSERT INTO actions(description, type, statut, responsable_id, date_limite, audit_id, created_at)
       VALUES(:desc,:type,'OUVERTE',:resp,:dl,:auditId,NOW()) RETURNING id`,
      { replacements:{
          desc:description, type:type||'CORRECTIVE',
          resp:responsable_id||null, dl:date_limite||null, auditId:audit_id||null,
        }, type:QueryTypes.INSERT }
    );
    return res.status(201).json({ message:'Action créée.', id:rows[0]?.id });
  } catch(err) {
    return res.status(500).json({ message:'Erreur.', detail:err.message });
  }
});

// ── PATCH changer le statut ──────────────────────────────────
// PATCH /api/actions/:id/statut  { statut: 'EN_COURS' | 'CLOTUREE' | 'OUVERTE' }
router.patch('/:id/statut', authenticateToken, canManage, async (req, res) => {
  try {
    const { statut } = req.body;
    const allowed = ['OUVERTE','EN_COURS','CLOTUREE'];
    if (!allowed.includes(statut)) return res.status(400).json({ message:'Statut invalide.' });

    const extra = statut === 'CLOTUREE'
      ? `, date_cloture = NOW()`
      : statut === 'EN_COURS'
      ? `, date_cloture = NULL`
      : `, date_cloture = NULL`;

    await sequelize.query(
      `UPDATE actions SET statut=:statut${extra} WHERE id=:id`,
      { replacements:{ statut, id:req.params.id }, type:QueryTypes.UPDATE }
    );
    return res.status(200).json({ message:`Statut → ${statut}` });
  } catch(err) {
    return res.status(500).json({ message:'Erreur.', detail:err.message });
  }
});

// ── PUT modifier une action ──────────────────────────────────
router.put('/:id', authenticateToken, canManage, async (req, res) => {
  try {
    const { description, type, responsable_id, date_limite } = req.body;
    await sequelize.query(
      `UPDATE actions SET description=:desc, type=:type, responsable_id=:resp, date_limite=:dl WHERE id=:id`,
      { replacements:{ desc:description, type:type||'CORRECTIVE', resp:responsable_id||null, dl:date_limite||null, id:req.params.id },
        type:QueryTypes.UPDATE }
    );
    return res.status(200).json({ message:'Action mise à jour.' });
  } catch(err) {
    return res.status(500).json({ message:'Erreur.', detail:err.message });
  }
});

// ── DELETE supprimer ─────────────────────────────────────────
router.delete('/:id', authenticateToken, canManage, async (req, res) => {
  try {
    await sequelize.query(`DELETE FROM actions WHERE id=:id`,
      { replacements:{ id:req.params.id }, type:QueryTypes.DELETE });
    return res.status(200).json({ message:'Supprimé.' });
  } catch(err) {
    return res.status(500).json({ message:'Erreur.', detail:err.message });
  }
});

module.exports = router;