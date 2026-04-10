// src/controllers/planification.controller.js — v5
// Ajout : gestion des audits en retard (overdue)
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');
const multer = require('multer');
const XLSX   = require('xlsx');
const path   = require('path');
const { onPlanifCreee } = require('../services/notification.service');

// ── Multer ──────────────────────────────────────────────────────────────────
const storage = multer.memoryStorage();
const _multerStorage = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    ['.xlsx', '.xls'].includes(ext) ? cb(null, true) : cb(new Error('Seuls .xlsx/.xls acceptés.'));
  },
});

const upload = {
  single: (fieldName) => (req, res, next) => {
    _multerStorage.single(fieldName)(req, res, (err) => {
      if (err && err.code === 'LIMIT_UNEXPECTED_FILE') return next();
      if (err) return next(err);
      next();
    });
  },
};

// ── Parser Excel ─────────────────────────────────────────────────────────────
function parseChecklistExcelBuffer(fileBuffer, originalname) {
  const wb = XLSX.read(fileBuffer, { type: 'buffer' });
  const results = [];
  for (const sheetName of wb.SheetNames) {
    if (sheetName.toLowerCase().includes('pdca')) continue;
    const ws   = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true });
    let headerRow = -1;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i] && rows[i].some(c => typeof c === 'string' && c.toLowerCase().replace(/\s/g, '').includes('action'))) {
        headerRow = i; break;
      }
    }
    if (headerRow === -1) continue;
    let titre = sheetName.trim();
    if (rows[0]) {
      for (const cell of rows[0]) {
        if (typeof cell === 'string' && cell.length > 10) { titre = cell.replace(/\n/g, ' ').trim(); break; }
      }
    }
    const criteres = [];
    let currentCategorie = 'Général';
    let ordre = 0;
    for (let i = headerRow + 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.every(c => c === null || c === undefined)) continue;
      if (row.some(c => typeof c === 'string' && c.toLowerCase().trim() === 'score')) break;
      const testeur = row[1];
      const libelle = row[2];
      if (!libelle || typeof libelle !== 'string' || !libelle.trim()) continue;
      if (testeur && typeof testeur === 'string' && testeur.trim()) currentCategorie = testeur.trim();
      criteres.push({ ordre: ordre++, libelle: libelle.trim(), categorie: currentCategorie, coefficient: 1, type: 'MANUEL', criticite: 'FAIBLE' });
    }
    if (criteres.length > 0) results.push({ sheetName: sheetName.trim(), titre, criteres });
  }
  return results;
}

// ── Helper date ───────────────────────────────────────────────────────────────
function isDatePassed(dateStr) {
  if (!dateStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const selected = new Date(dateStr + 'T00:00:00');
  return selected < today;
}

// ══════════════════════════════════════════════════════════════════════════════
// GET /planification/overdue — Audits dépassés non accomplis
// ══════════════════════════════════════════════════════════════════════════════
const getOverdueAudits = async (req, res) => {
  try {
    const userId   = req.user.id;
    const userRole = req.user.role;

    const roleFilter = userRole === 'ADMIN'
      ? ''
      : `AND (p.manager_id = :userId OR p.auditeur_id = :userId)`;

    const rows = await sequelize.query(`
      SELECT
        p.id,
        p.date_planifiee,
        p.type_audit,
        p.statut,
        cl.name              AS checklist_name,
        cl.id                AS checklist_id,
        COALESCE(z.name, 'N/A')  AS zone,
        COALESCE(e.name, 'N/A')  AS equipement,
        u_aud.name           AS auditeur,
        u_aud.id             AS auditeur_id,
        u_mgr.name           AS manager,
        a.id                 AS audit_id,
        a.statut             AS audit_statut,
        DATE_PART('day', NOW() - p.date_planifiee) AS jours_retard
      FROM planifications p
      JOIN users u_aud  ON u_aud.id  = p.auditeur_id
      JOIN users u_mgr  ON u_mgr.id  = p.manager_id
      JOIN checklists cl ON cl.id    = p.checklist_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z       ON z.id = e.zone_id
      LEFT JOIN audits a      ON a.planification_id = p.id
      WHERE
        p.date_planifiee < NOW()
        AND p.statut != 'ANNULE'
        AND (a.id IS NULL OR a.statut != 'CLOTURE')
        ${roleFilter}
      ORDER BY p.date_planifiee ASC
    `, { replacements: { userId }, type: QueryTypes.SELECT });

    return res.status(200).json({
      overdueAudits: rows.map(r => ({
        id:            r.id,
        dateStr:       new Date(r.date_planifiee).toISOString().slice(0, 10),
        typeAudit:     r.type_audit,
        statut:        r.statut,
        checklistName: r.checklist_name,
        checklistId:   r.checklist_id,
        zone:          r.zone,
        equipement:    r.equipement,
        auditeur:      r.auditeur,
        auditeurId:    r.auditeur_id,
        manager:       r.manager,
        auditId:       r.audit_id || null,
        auditStatut:   r.audit_statut || null,
        joursRetard:   Math.floor(r.jours_retard),
      })),
    });
  } catch (err) {
    console.error('[getOverdueAudits]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// PATCH /planification/:id/reassign — Réaffecter à un autre auditeur
// body: { auditeur_id, new_date? }
// ══════════════════════════════════════════════════════════════════════════════
const reassignMission = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { auditeur_id, new_date } = req.body;

    if (!auditeur_id) { await t.rollback(); return res.status(400).json({ message: 'auditeur_id requis.' }); }

    const [targetUser] = await sequelize.query(
      `SELECT id, name FROM users WHERE id = :id AND is_active = true AND role IN ('AUDITEUR','MANAGER')`,
      { replacements: { id: parseInt(auditeur_id) }, type: QueryTypes.SELECT, transaction: t }
    );
    if (!targetUser) { await t.rollback(); return res.status(400).json({ message: 'Auditeur introuvable.' }); }

    if (new_date && isDatePassed(new_date)) {
      await t.rollback();
      return res.status(400).json({ message: 'La nouvelle date ne peut pas être dans le passé.' });
    }

    const updateDate = new_date ? `, date_planifiee = :newDate` : '';
    await sequelize.query(
      `UPDATE planifications SET auditeur_id=:audId, statut='PLANIFIE' ${updateDate}, "updatedAt"=NOW() WHERE id=:id`,
      { replacements: { audId: parseInt(auditeur_id), id: parseInt(id), newDate: new_date || null }, type: QueryTypes.UPDATE, transaction: t }
    );

    await t.commit();
    return res.status(200).json({ message: `✅ Mission réaffectée à ${targetUser.name}.`, auditeurName: targetUser.name });
  } catch (err) {
    await t.rollback();
    console.error('[reassignMission]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// PATCH /planification/:id/reschedule — Reporter à une nouvelle date
// body: { new_date }
// ══════════════════════════════════════════════════════════════════════════════
const rescheduleMission = async (req, res) => {
  try {
    const { id } = req.params;
    const { new_date } = req.body;

    if (!new_date) return res.status(400).json({ message: 'new_date requis.' });
    if (isDatePassed(new_date)) return res.status(400).json({ message: 'La nouvelle date ne peut pas être dans le passé.' });

    await sequelize.query(
      `UPDATE planifications SET date_planifiee=:newDate, statut='PLANIFIE', "updatedAt"=NOW() WHERE id=:id`,
      { replacements: { newDate: new_date, id: parseInt(id) }, type: QueryTypes.UPDATE }
    );

    return res.status(200).json({ message: `✅ Mission reportée au ${new_date}.` });
  } catch (err) {
    console.error('[rescheduleMission]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// GET /planification/preview
// ══════════════════════════════════════════════════════════════════════════════
const previewExcel = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Fichier requis.' });
    const sheets = parseChecklistExcelBuffer(req.file.buffer, req.file.originalname);
    return res.status(200).json({ sheets });
  } catch (err) {
    console.error('[previewExcel]', err);
    return res.status(500).json({ message: 'Erreur parsing.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// GET /planification — Calendrier mensuel
// ══════════════════════════════════════════════════════════════════════════════
const getCalendrier = async (req, res) => {
  try {
    const { year, month } = req.query;
    const userId   = req.user.id;
    const userRole = req.user.role;
    const y = parseInt(year)  || new Date().getFullYear();
    const m = parseInt(month) || (new Date().getMonth() + 1);

    const roleFilter = userRole === 'ADMIN'
      ? ''
      : `AND (p.manager_id=:userId OR p.auditeur_id=:userId)`;

    const planifs = await sequelize.query(`
      SELECT p.id, p.date_planifiee, p.type_audit, p.statut,
        cl.name as checklist_name,
        COALESCE(z.name,'N/A') as zone,
        COALESCE(e.name,'N/A') as equipement,
        u_aud.name as auditeur, u_aud.id as auditeur_id,
        a.id as audit_id, a.statut as audit_statut, a.score,
        EXISTS(
          SELECT 1 FROM planifications p2
          WHERE p2.auditeur_id=p.auditeur_id
            AND DATE(p2.date_planifiee)=DATE(p.date_planifiee)
            AND p2.id!=p.id AND p2.statut!='ANNULE'
        ) as has_conflict
      FROM planifications p
      JOIN users u_aud ON u_aud.id=p.auditeur_id
      JOIN users u_mgr ON u_mgr.id=p.manager_id
      JOIN checklists cl ON cl.id=p.checklist_id
      LEFT JOIN equipements e ON e.id=p.equipement_id
      LEFT JOIN zones z ON z.id=e.zone_id
      LEFT JOIN audits a ON a.planification_id=p.id
      WHERE EXTRACT(YEAR  FROM p.date_planifiee)=:year
        AND EXTRACT(MONTH FROM p.date_planifiee)=:month
        ${roleFilter}
      ORDER BY p.date_planifiee`,
      { replacements: { year: y, month: m, userId }, type: QueryTypes.SELECT }
    );

    const assignables = await sequelize.query(
      `SELECT id,name,role FROM users WHERE role IN ('AUDITEUR','MANAGER') AND is_active=true ORDER BY role DESC,name`,
      { type: QueryTypes.SELECT }
    );
    const zones = await sequelize.query(`
      SELECT z.id,z.name,z.code,
        COALESCE(json_agg(json_build_object('id',e.id,'name',e.name,'identifier',COALESCE(e.identifier,'')))
          FILTER (WHERE e.id IS NOT NULL),'[]'::json) as equipements
      FROM zones z LEFT JOIN equipements e ON e.zone_id=z.id
      WHERE z.is_active=true GROUP BY z.id,z.name,z.code ORDER BY z.name`,
      { type: QueryTypes.SELECT }
    );
    const checklists = await sequelize.query(
      `SELECT id,name,type_audit,version FROM checklists WHERE is_active=true ORDER BY name`,
      { type: QueryTypes.SELECT }
    );

    return res.status(200).json({
      planifications: planifs.map(p => ({
        id: p.id, date: new Date(p.date_planifiee).getDate(),
        dateStr: new Date(p.date_planifiee).toISOString().slice(0, 10),
        typeAudit: p.type_audit, statut: p.statut,
        checklistName: p.checklist_name, zone: p.zone, equipement: p.equipement,
        auditeur: p.auditeur, auditeurId: p.auditeur_id,
        auditId: p.audit_id || null, auditStatut: p.audit_statut || null,
        score: p.score ? Math.round(parseFloat(p.score)) : null,
        hasConflict: p.has_conflict,
      })),
      auditeurs: assignables, assignables, zones, checklists, year: y, month: m,
    });
  } catch (err) {
    console.error('[planif] getCalendrier:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// POST /planification — Créer mission
// ══════════════════════════════════════════════════════════════════════════════
const creerMission = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const {
      auditeur_id, type_audit, date_planifiee, equipement_id,
      checklist_id, checklist_name, passing_threshold = 70,
      sheet_index = 0, notes = '', criteres_manuels
    } = req.body;

    const managerId = req.user.id;
    let finalChecklistId = checklist_id ? parseInt(checklist_id) : null;

    const [targetUser] = await sequelize.query(
      `SELECT id, name, role FROM users WHERE id = :id AND is_active = true`,
      { replacements: { id: parseInt(auditeur_id) }, type: QueryTypes.SELECT, transaction: t }
    );
    if (!targetUser) { await t.rollback(); return res.status(400).json({ message: 'Utilisateur introuvable.' }); }
    if (!['MANAGER', 'AUDITEUR'].includes(targetUser.role)) {
      await t.rollback(); return res.status(400).json({ message: "L'auditeur doit être MANAGER ou AUDITEUR." });
    }

    if (!date_planifiee) { await t.rollback(); return res.status(400).json({ message: 'La date planifiée est obligatoire.' }); }
    if (isDatePassed(date_planifiee)) {
      await t.rollback();
      return res.status(400).json({ message: "Impossible de planifier une mission à une date passée." });
    }

    if (finalChecklistId) {
      const [existing] = await sequelize.query(
        `SELECT id FROM checklists WHERE id = :id AND is_active = true`,
        { replacements: { id: finalChecklistId }, type: QueryTypes.SELECT, transaction: t }
      );
      if (!existing) { await t.rollback(); return res.status(400).json({ message: 'Checklist existante introuvable.' }); }
    } else if (criteres_manuels && !req.file) {
      let criteresManuels = [];
      try { criteresManuels = typeof criteres_manuels === 'string' ? JSON.parse(criteres_manuels) : criteres_manuels; }
      catch (e) { await t.rollback(); return res.status(400).json({ message: 'Format criteres_manuels invalide.' }); }
      const lignesValides = criteresManuels.filter(c => (c.libelle && c.libelle.trim()) || (c.action && c.action.trim()));
      if (lignesValides.length === 0) { await t.rollback(); return res.status(400).json({ message: 'Aucun critère valide fourni.' }); }
      const clName = (checklist_name || '').trim() || `Checklist ${type_audit}`;
      const [[newCl]] = await sequelize.query(
        `INSERT INTO checklists (created_by,type_audit,name,version,passing_threshold,is_active,"createdAt","updatedAt")
         VALUES (:createdBy,:typeAudit,:name,1,:threshold,true,NOW(),NOW()) RETURNING id`,
        { replacements: { createdBy: managerId, typeAudit: type_audit, name: clName, threshold: parseFloat(passing_threshold) }, type: QueryTypes.INSERT, transaction: t }
      );
      finalChecklistId = newCl.id;
      for (const c of lignesValides) {
        await sequelize.query(
          `INSERT INTO criteres (checklist_id,libelle,categorie,type,criticite,coefficient,ordre,mode_verification,ssh_command,ssh_expected,"createdAt","updatedAt")
           VALUES (:clId,:libelle,:categorie,'MANUEL',:criticite,:coefficient,:ordre,'MANUEL',NULL,NULL,NOW(),NOW())`,
          { replacements: { clId: finalChecklistId, libelle: (c.libelle || c.action || '').trim(), categorie: (c.categorie || c.testeur || 'Général').trim() || 'Général', criticite: c.criticite || 'FAIBLE', coefficient: c.coefficient || 1, ordre: c.ordre || 0 }, type: QueryTypes.INSERT, transaction: t }
        );
      }
    } else if (req.file && req.file.buffer) {
      const sheets = parseChecklistExcelBuffer(req.file.buffer, req.file.originalname);
      const idx = parseInt(sheet_index) || 0;
      const sheet = sheets[idx];
      if (!sheet || sheet.criteres.length === 0) { await t.rollback(); return res.status(400).json({ message: 'Aucun critère trouvé dans le fichier Excel.' }); }
      let sshConfigMap = {};
      if (req.body.ssh_config) {
        try { const arr = typeof req.body.ssh_config === 'string' ? JSON.parse(req.body.ssh_config) : req.body.ssh_config; arr.forEach(i => { sshConfigMap[i.ordre] = i; }); }
        catch (err) { console.warn('[creerMission] Erreur parsing ssh_config:', err); }
      }
      const clName = checklist_name || sheet.titre || `Checklist ${type_audit}`;
      const [[newCl]] = await sequelize.query(
        `INSERT INTO checklists (created_by,type_audit,name,version,passing_threshold,is_active,"createdAt","updatedAt")
         VALUES (:createdBy,:typeAudit,:name,1,:threshold,true,NOW(),NOW()) RETURNING id`,
        { replacements: { createdBy: managerId, typeAudit: type_audit, name: clName, threshold: parseFloat(passing_threshold) }, type: QueryTypes.INSERT, transaction: t }
      );
      finalChecklistId = newCl.id;
      for (const c of sheet.criteres) {
        const ssh = sshConfigMap[c.ordre] || {};
        const mode = ssh.modeVerification === 'SSH' ? 'SSH' : 'MANUEL';
        await sequelize.query(
          `INSERT INTO criteres (checklist_id,libelle,categorie,type,criticite,coefficient,ordre,mode_verification,ssh_command,ssh_expected,"createdAt","updatedAt")
           VALUES (:clId,:libelle,:categorie,'MANUEL',:criticite,:coefficient,:ordre,:mode,:sshCmd,:sshExpect,NOW(),NOW())`,
          { replacements: { clId: finalChecklistId, libelle: c.libelle, categorie: c.categorie, criticite: c.criticite, coefficient: c.coefficient, ordre: c.ordre, mode, sshCmd: ssh.sshCommand || null, sshExpect: ssh.sshExpected || null }, type: QueryTypes.INSERT, transaction: t }
        );
      }
    }

    if (!finalChecklistId) {
      await t.rollback();
      return res.status(400).json({ message: 'Checklist requise.' });
    }

    const [conflict] = await sequelize.query(
      `SELECT id FROM planifications WHERE auditeur_id=:aud AND DATE(date_planifiee)=:date AND statut!='ANNULE'`,
      { replacements: { aud: parseInt(auditeur_id), date: date_planifiee }, type: QueryTypes.SELECT, transaction: t }
    );
    const [[planif]] = await sequelize.query(
      `INSERT INTO planifications (manager_id,auditeur_id,checklist_id,equipement_id,type_audit,date_planifiee,statut,notes,"createdAt","updatedAt")
       VALUES (:mgr,:aud,:cl,:equip,:type,:date,'PLANIFIE',:notes,NOW(),NOW()) RETURNING id`,
      { replacements: { mgr: managerId, aud: parseInt(auditeur_id), cl: finalChecklistId, equip: equipement_id ? parseInt(equipement_id) : null, type: type_audit, date: date_planifiee, notes: notes || null }, type: QueryTypes.INSERT, transaction: t }
    );

    const [cl] = await sequelize.query(`SELECT name FROM checklists WHERE id=:id`, { replacements: { id: finalChecklistId }, type: QueryTypes.SELECT, transaction: t });
    let zoneName = 'N/A';
    if (equipement_id) {
      const [zone] = await sequelize.query(`SELECT COALESCE(z.name,'N/A') as zone FROM equipements e LEFT JOIN zones z ON z.id=e.zone_id WHERE e.id=:eqId`, { replacements: { eqId: parseInt(equipement_id) }, type: QueryTypes.SELECT, transaction: t });
      zoneName = zone?.zone || 'N/A';
    }
    await onPlanifCreee({ planifId: planif.id, auditeurId: parseInt(auditeur_id), managerId, datePlanifiee: date_planifiee, checklistName: cl?.name || 'Audit', zone: zoneName, transaction: t });
    await t.commit();

    return res.status(201).json({
      message: conflict ? '⚠️ Mission créée avec conflit.' : '✅ Mission planifiée avec succès.',
      planifId: planif.id, checklistId: finalChecklistId, hasConflict: !!conflict,
    });
  } catch (err) {
    await t.rollback();
    console.error('[planif] creerMission:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// DELETE /planification/:id — Annuler une mission
// ══════════════════════════════════════════════════════════════════════════════
const annulerMission = async (req, res) => {
  try {
    await sequelize.query(`UPDATE planifications SET statut='ANNULE' WHERE id=:id`,
      { replacements: { id: req.params.id }, type: QueryTypes.UPDATE });
    return res.status(200).json({ message: 'Annulée.' });
  } catch (err) {
    console.error('[annulerMission]', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

module.exports = {
  getCalendrier,
  creerMission,
  annulerMission,
  previewExcel,
  upload,
  getOverdueAudits,
  reassignMission,
  rescheduleMission,
};