// ============================================================
//  src/controllers/planification.controller.js  — v2
//  Modifications:
//  - creerMission: auditeur peut être MANAGER ou AUDITEUR
//  - getCalendrier: liste users incluant MANAGERs
//  - Notification J-7 et J créées automatiquement à la planification
// ============================================================
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');
const multer = require('multer');
const XLSX   = require('xlsx');
const path   = require('path');
const fs     = require('fs');

const upload = multer({
  dest: '/tmp/uploads/',
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    ['.xlsx','.xls'].includes(ext) ? cb(null,true) : cb(new Error('Seuls .xlsx/.xls acceptés.'));
  },
});

// ── Parser Excel ──────────────────────────────────────────────
function parseChecklistExcel(filePath) {
  const wb = XLSX.readFile(filePath);
  const results = [];
  for (const sheetName of wb.SheetNames) {
    if (sheetName.toLowerCase().includes('pdca')) continue;
    const ws   = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true });
    let headerRow = -1;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].some(c => typeof c === 'string' && c.toLowerCase().replace(/\s/g,'').includes('action'))) {
        headerRow = i; break;
      }
    }
    if (headerRow === -1) continue;
    let titre = sheetName.trim();
    for (const cell of (rows[0] || [])) {
      if (typeof cell === 'string' && cell.length > 10) { titre = cell.replace(/\n/g,' ').trim(); break; }
    }
    const criteres = [];
    let currentCategorie = 'Général';
    let ordre = 0;
    for (let i = headerRow + 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.every(c => c === null)) continue;
      if (row.some(c => typeof c === 'string' && c.toLowerCase().trim() === 'score')) break;
      const testeur = row[1]; const libelle = row[2];
      if (!libelle || typeof libelle !== 'string' || !libelle.trim()) continue;
      if (testeur && typeof testeur === 'string' && testeur.trim()) currentCategorie = testeur.trim();
      criteres.push({ ordre: ordre++, libelle: libelle.trim(), categorie: currentCategorie, coefficient: 1, type: 'MANUEL', criticite: 'FAIBLE' });
    }
    if (criteres.length > 0) results.push({ sheetName: sheetName.trim(), titre, criteres });
  }
  return results;
}

// ── Créer notifications J-7 et J ─────────────────────────────
async function createPlanifNotifications(planifId, auditeurId, datePlanifiee, checklistName, t) {
  const dateAudit = new Date(datePlanifiee);

  // J-7
  const dateJ7 = new Date(dateAudit);
  dateJ7.setDate(dateJ7.getDate() - 7);

  // J (jour même à 8h00)
  const dateJ = new Date(dateAudit);
  dateJ.setHours(8, 0, 0, 0);

  const notifs = [
    {
      type: 'RAPPEL_J7',
      niveau: 'INFO',
      message: `Rappel J-7 : Audit "${checklistName}" prévu le ${dateAudit.toLocaleDateString('fr-FR')}`,
      scheduledFor: dateJ7,
    },
    {
      type: 'RAPPEL_JOUR',
      niveau: 'WARNING',
      message: `Aujourd'hui : Audit "${checklistName}" à réaliser — Bonne chance !`,
      scheduledFor: dateJ,
    },
  ];

  for (const n of notifs) {
    await sequelize.query(
      `INSERT INTO alertes (audit_id, planification_id, user_id, type, niveau, message, source, is_lu, scheduled_for, created_at)
       VALUES (NULL, :planifId, :userId, :type, :niveau, :message, 'SYSTEME', false, :scheduledFor, NOW())`,
      {
        replacements: { planifId, userId: auditeurId, type: n.type, niveau: n.niveau, message: n.message, scheduledFor: n.scheduledFor },
        type: QueryTypes.INSERT,
        transaction: t,
      }
    );
  }
}

// GET: préview Excel
const previewExcel = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Fichier requis.' });
    const sheets = parseChecklistExcel(req.file.path);
    fs.unlink(req.file.path, () => {});
    return res.status(200).json({ sheets });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    return res.status(500).json({ message: 'Erreur parsing.', detail: err.message });
  }
};

// GET: calendrier
const getCalendrier = async (req, res) => {
  try {
    const { year, month } = req.query;
    const userId   = req.user.id;
    const userRole = req.user.role;
    const y = parseInt(year)  || new Date().getFullYear();
    const m = parseInt(month) || (new Date().getMonth() + 1);

    const roleFilter = userRole === 'ADMIN'
      ? ''
      : `AND (p.manager_id = :userId OR p.auditeur_id = :userId)`;

    const planifs = await sequelize.query(`
      SELECT p.id, p.date_planifiee, p.type_audit, p.statut,
        cl.name as checklist_name,
        COALESCE(z.name,'N/A') as zone,
        COALESCE(e.name,'N/A') as equipement,
        u_aud.name as auditeur, u_aud.id as auditeur_id,
        a.id as audit_id, a.statut as audit_statut, a.score,
        EXISTS(
          SELECT 1 FROM planifications p2
          WHERE p2.auditeur_id = p.auditeur_id
            AND DATE(p2.date_planifiee) = DATE(p.date_planifiee)
            AND p2.id != p.id AND p2.statut != 'ANNULE'
        ) as has_conflict
      FROM planifications p
      JOIN users u_aud ON u_aud.id = p.auditeur_id
      JOIN users u_mgr ON u_mgr.id = p.manager_id
      JOIN checklists cl ON cl.id  = p.checklist_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      LEFT JOIN audits a ON a.planification_id = p.id
      WHERE EXTRACT(YEAR  FROM p.date_planifiee) = :year
        AND EXTRACT(MONTH FROM p.date_planifiee) = :month
        ${roleFilter}
      ORDER BY p.date_planifiee`,
      { replacements: { year: y, month: m, userId }, type: QueryTypes.SELECT }
    );

    // ── Inclure MANAGERS + AUDITEURS comme auditeurs potentiels ──
    const assignables = await sequelize.query(
      `SELECT id, name, role FROM users
       WHERE role IN ('AUDITEUR','MANAGER') AND is_active = true
       ORDER BY role DESC, name`,
      { type: QueryTypes.SELECT }
    );

    const zones = await sequelize.query(`
      SELECT z.id, z.name, z.code,
        COALESCE(json_agg(json_build_object('id',e.id,'name',e.name,'identifier',COALESCE(e.identifier,'')))
          FILTER (WHERE e.id IS NOT NULL),'[]'::json) as equipements
      FROM zones z LEFT JOIN equipements e ON e.zone_id=z.id
      WHERE z.is_active=true GROUP BY z.id,z.name,z.code ORDER BY z.name`,
      { type: QueryTypes.SELECT }
    );
    const checklists = await sequelize.query(
      `SELECT id, name, type_audit, version FROM checklists WHERE is_active=true ORDER BY name`,
      { type: QueryTypes.SELECT }
    );

    return res.status(200).json({
      planifications: planifs.map(p => ({
        id: p.id, date: new Date(p.date_planifiee).getDate(),
        dateStr: new Date(p.date_planifiee).toISOString().slice(0,10),
        typeAudit: p.type_audit, statut: p.statut,
        checklistName: p.checklist_name, zone: p.zone, equipement: p.equipement,
        auditeur: p.auditeur, auditeurId: p.auditeur_id,
        auditId: p.audit_id||null, auditStatut: p.audit_statut||null,
        score: p.score ? Math.round(parseFloat(p.score)) : null,
        hasConflict: p.has_conflict,
      })),
      auditeurs: assignables, // renamed but backward-compat kept
      assignables,
      zones, checklists, year: y, month: m,
    });
  } catch (err) {
    console.error('[planif] getCalendrier:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// POST: créer mission
const creerMission = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const {
      auditeur_id, type_audit, date_planifiee,
      equipement_id, checklist_id, checklist_name,
      passing_threshold = 70, sheet_index = 0, notes = '',
    } = req.body;

    const managerId = req.user.id;
    let finalChecklistId = checklist_id ? parseInt(checklist_id) : null;

    // Valider que l'auditeur_id est un MANAGER ou AUDITEUR
    const [targetUser] = await sequelize.query(
      `SELECT id, name, role FROM users WHERE id = :id AND is_active = true`,
      { replacements: { id: parseInt(auditeur_id) }, type: QueryTypes.SELECT, transaction: t }
    );
    if (!targetUser) {
      await t.rollback();
      return res.status(400).json({ message: 'Utilisateur introuvable.' });
    }
    if (!['MANAGER','AUDITEUR'].includes(targetUser.role)) {
      await t.rollback();
      return res.status(400).json({ message: 'L\'auditeur doit être un MANAGER ou AUDITEUR.' });
    }

    // Import Excel si fourni
    if (req.file && !finalChecklistId) {
      const sheets = parseChecklistExcel(req.file.path);
      fs.unlink(req.file.path, () => {});
      const idx   = parseInt(sheet_index) || 0;
      const sheet = sheets[idx];
      if (!sheet || sheet.criteres.length === 0) {
        await t.rollback();
        return res.status(400).json({ message: 'Aucun critère trouvé.' });
      }

      // Lire la config SSH envoyée par le frontend (tableau indexé par ordre)
      let sshConfigMap = {}; // { ordre: { modeVerification, sshCommand, sshExpected } }
      if (req.body.ssh_config) {
        try {
          const sshArr = JSON.parse(req.body.ssh_config);
          sshArr.forEach(item => { sshConfigMap[item.ordre] = item; });
        } catch (e) { /* ssh_config mal formé, on ignore */ }
      }

      const clName = checklist_name || sheet.titre || `Checklist ${type_audit}`;
      const [[newCl]] = await sequelize.query(
        `INSERT INTO checklists (created_by,type_audit,name,version,passing_threshold,is_active,created_at)
         VALUES (:createdBy,:typeAudit,:name,1,:threshold,true,NOW()) RETURNING id`,
        { replacements:{createdBy:managerId,typeAudit:type_audit,name:clName,threshold:parseFloat(passing_threshold)}, type:QueryTypes.INSERT, transaction:t }
      );
      finalChecklistId = newCl.id;

      for (const c of sheet.criteres) {
        // Appliquer la config SSH si définie pour cet ordre
        const ssh       = sshConfigMap[c.ordre] || {};
        const mode      = ssh.modeVerification === 'SSH' ? 'SSH' : 'MANUEL';
        const sshCmd    = ssh.sshCommand    || null;
        const sshExpect = ssh.sshExpected   || null;

        await sequelize.query(
          `INSERT INTO criteres
             (checklist_id, libelle, categorie, type, criticite, coefficient, ordre,
              mode_verification, ssh_command, ssh_expected)
           VALUES
             (:clId, :libelle, :categorie, 'MANUEL', :criticite, :coefficient, :ordre,
              :mode, :sshCmd, :sshExpect)`,
          {
            replacements: {
              clId: finalChecklistId, libelle: c.libelle, categorie: c.categorie,
              criticite: c.criticite, coefficient: c.coefficient, ordre: c.ordre,
              mode, sshCmd, sshExpect,
            },
            type: QueryTypes.INSERT, transaction: t,
          }
        );
      }
    } else if (req.file) { fs.unlink(req.file.path, ()=>{}); }

    if (!finalChecklistId) {
      await t.rollback();
      return res.status(400).json({ message: 'Checklist requise.' });
    }

    // Vérifier conflit
    const [conflict] = await sequelize.query(
      `SELECT id FROM planifications WHERE auditeur_id=:aud AND DATE(date_planifiee)=:date AND statut!='ANNULE'`,
      { replacements:{aud:parseInt(auditeur_id),date:date_planifiee}, type:QueryTypes.SELECT, transaction:t }
    );

    const [[planif]] = await sequelize.query(
      `INSERT INTO planifications (manager_id,auditeur_id,checklist_id,equipement_id,type_audit,date_planifiee,statut,notes,created_at)
       VALUES (:mgr,:aud,:cl,:equip,:type,:date,'PLANIFIE',:notes,NOW()) RETURNING id`,
      { replacements:{mgr:managerId,aud:parseInt(auditeur_id),cl:finalChecklistId,equip:equipement_id?parseInt(equipement_id):null,type:type_audit,date:date_planifiee,notes:notes||null}, type:QueryTypes.INSERT, transaction:t }
    );

    // Récupérer le nom de la checklist pour les notifications
    const [cl] = await sequelize.query(
      `SELECT name FROM checklists WHERE id = :id`,
      { replacements: { id: finalChecklistId }, type: QueryTypes.SELECT, transaction: t }
    );

    // Créer notifications J-7 et J pour l'auditeur assigné
    await createPlanifNotifications(planif.id, parseInt(auditeur_id), date_planifiee, cl?.name || 'Audit', t);

    await t.commit();
    return res.status(201).json({
      message: conflict ? '⚠️ Mission créée avec conflit.' : '✅ Mission planifiée.',
      planifId: planif.id, checklistId: finalChecklistId, hasConflict: !!conflict,
    });
  } catch (err) {
    await t.rollback();
    if (req.file) fs.unlink(req.file.path, ()=>{});
    console.error('[planif] creerMission:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

const annulerMission = async (req, res) => {
  try {
    await sequelize.query(`UPDATE planifications SET statut='ANNULE' WHERE id=:id`,
      { replacements:{id:req.params.id}, type:QueryTypes.UPDATE });
    return res.status(200).json({ message: 'Annulée.' });
  } catch (err) { return res.status(500).json({ message: 'Erreur interne.' }); }
};

module.exports = { getCalendrier, creerMission, annulerMission, previewExcel, upload };