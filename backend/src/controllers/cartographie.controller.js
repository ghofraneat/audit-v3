// src/controllers/cartographie.controller.js
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

// ══════════════════════════════════════════════════════════════
//  GET /cartographie  — arbre complet + stats
// ══════════════════════════════════════════════════════════════
const getCartographie = async (req, res) => {
  try {
    // ── Zones avec stats ──────────────────────────────────────
    const zones = await sequelize.query(`
      SELECT
        z.id, z.name,
        COALESCE(z.code,'')        AS code,
        COALESCE(z.description,'') AS description,
        COALESCE(z.color,'#10b981') AS color,
        COALESCE(AVG(a.score),0)::int                                              AS score_moyen,
        COUNT(DISTINCT p.id) FILTER (WHERE p.statut NOT IN ('ANNULE'))             AS total_missions,
        COUNT(DISTINCT p.id) FILTER (WHERE p.statut = 'EN_COURS')                 AS missions_actives,
        COUNT(DISTINCT e.id)                                                       AS nb_equipements
      FROM zones z
      LEFT JOIN equipements e   ON e.zone_id = z.id   AND e.is_active = true
      LEFT JOIN planifications p ON p.equipement_id = e.id
      LEFT JOIN audits a         ON a.planification_id = p.id AND a.statut = 'CLOTURE'
      WHERE z.is_active = true
      GROUP BY z.id
      ORDER BY z.name`,
      { type: QueryTypes.SELECT }
    );

    // ── Lignes de production ──────────────────────────────────
    // La table peut ne pas exister encore → on la crée à la volée
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS lignes_production (
        id         SERIAL PRIMARY KEY,
        zone_id    INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
        name       VARCHAR(150) NOT NULL,
        code       VARCHAR(50),
        description TEXT,
        statut     VARCHAR(30) DEFAULT 'ACTIVE',
        is_active  BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )`, { type: QueryTypes.RAW }
    );

    const lignes = await sequelize.query(`
      SELECT
        lp.id, lp.zone_id, lp.name,
        COALESCE(lp.code,'')   AS code,
        COALESCE(lp.statut,'ACTIVE') AS statut,
        COUNT(DISTINCT e.id)          AS nb_equipements,
        COALESCE(AVG(a.score),0)::int AS score_moyen,
        COUNT(DISTINCT p.id) FILTER (WHERE p.statut='EN_COURS') AS missions_actives
      FROM lignes_production lp
      LEFT JOIN equipements   e  ON e.ligne_id = lp.id AND e.is_active = true
      LEFT JOIN planifications p  ON p.equipement_id = e.id
      LEFT JOIN audits         a  ON a.planification_id = p.id AND a.statut = 'CLOTURE'
      WHERE lp.is_active = true
      GROUP BY lp.id
      ORDER BY lp.zone_id, lp.name`,
      { type: QueryTypes.SELECT }
    );

    // ── Équipements ───────────────────────────────────────────
    // Ajouter colonne ligne_id si manquante
    await sequelize.query(`ALTER TABLE equipements ADD COLUMN IF NOT EXISTS ligne_id INTEGER REFERENCES lignes_production(id) ON DELETE SET NULL`, { type: QueryTypes.RAW }).catch(()=>{});
    await sequelize.query(`ALTER TABLE equipements ADD COLUMN IF NOT EXISTS type       VARCHAR(80) DEFAULT 'Équipement'`, { type: QueryTypes.RAW }).catch(()=>{});
    await sequelize.query(`ALTER TABLE equipements ADD COLUMN IF NOT EXISTS statut     VARCHAR(30) DEFAULT 'OK'`, { type: QueryTypes.RAW }).catch(()=>{});
    await sequelize.query(`ALTER TABLE equipements ADD COLUMN IF NOT EXISTS description TEXT`, { type: QueryTypes.RAW }).catch(()=>{});
    await sequelize.query(`ALTER TABLE zones ADD COLUMN IF NOT EXISTS color VARCHAR(30) DEFAULT '#10b981'`, { type: QueryTypes.RAW }).catch(()=>{});
    await sequelize.query(`ALTER TABLE zones ADD COLUMN IF NOT EXISTS code  VARCHAR(50)`, { type: QueryTypes.RAW }).catch(()=>{});
    await sequelize.query(`ALTER TABLE zones ADD COLUMN IF NOT EXISTS description TEXT`, { type: QueryTypes.RAW }).catch(()=>{});

    const equipements = await sequelize.query(`
      SELECT
        e.id, e.zone_id, e.ligne_id, e.name,
        COALESCE(e.identifier,'')  AS identifier,
        COALESCE(e.type,'Équipement') AS type,
        COALESCE(e.statut,'OK')    AS statut,
        e.description,
        e.ssh_host, e.ssh_user, e.ssh_port,
        -- Dernier audit
        last_a.score               AS last_score,
        last_p.date_planifiee      AS last_audit_date,
        -- SSH critères
        COUNT(DISTINCT c.id) FILTER (WHERE c.mode_verification='SSH')  AS criteres_ssh,
        COUNT(DISTINCT ra.id) FILTER (WHERE ra.mode_saisie='SSH')       AS ssh_executes,
        -- Actions ouvertes
        COUNT(DISTINCT act.id) FILTER (WHERE act.statut IN ('OUVERTE','EN_COURS')) AS actions_ouvertes
      FROM equipements e
      -- Dernier audit via subquery
      LEFT JOIN LATERAL (
        SELECT a2.score, p2.date_planifiee
        FROM audits a2
        JOIN planifications p2 ON p2.id = a2.planification_id
        WHERE p2.equipement_id = e.id AND a2.statut = 'CLOTURE'
        ORDER BY a2.id DESC LIMIT 1
      ) AS sub ON true
      LEFT JOIN planifications last_p ON last_p.equipement_id = e.id
      LEFT JOIN audits last_a ON last_a.planification_id = last_p.id AND last_a.statut = 'CLOTURE'
      LEFT JOIN checklists cl ON cl.id = last_p.checklist_id
      LEFT JOIN criteres c    ON c.checklist_id = cl.id
      LEFT JOIN resultats_audit ra ON ra.critere_id = c.id AND ra.audit_id = last_a.id
      LEFT JOIN actions act   ON act.audit_id = last_a.id
      WHERE e.is_active = true
      GROUP BY e.id, last_a.score, last_p.date_planifiee
      ORDER BY e.zone_id, e.ligne_id NULLS LAST, e.name`,
      { type: QueryTypes.SELECT }
    );

    // ── Assembler l'arbre ─────────────────────────────────────
    const tree = zones.map(z => ({
      id:              z.id,
      name:            z.name,
      code:            z.code,
      description:     z.description,
      color:           z.color || '#10b981',
      scoreMoyen:      z.score_moyen,
      totalMissions:   parseInt(z.total_missions)   || 0,
      missionsActives: parseInt(z.missions_actives) || 0,
      nbEquipements:   parseInt(z.nb_equipements)   || 0,
      lignes: lignes
        .filter(l => parseInt(l.zone_id) === z.id)
        .map(l => ({
          id:              l.id,
          zoneId:          l.zone_id,
          name:            l.name,
          code:            l.code,
          statut:          l.statut,
          scoreMoyen:      l.score_moyen,
          nbEquipements:   parseInt(l.nb_equipements)   || 0,
          missionsActives: parseInt(l.missions_actives) || 0,
          equipements: equipements
            .filter(e => e.ligne_id === l.id)
            .map(mapEq),
        })),
      // Équipements sans ligne rattachés directement à la zone
      equipementsSansLigne: equipements
        .filter(e => parseInt(e.zone_id) === z.id && !e.ligne_id)
        .map(mapEq),
    }));

    // ── Stats globales ────────────────────────────────────────
    const [g] = await sequelize.query(`
      SELECT
        COUNT(DISTINCT z.id)  AS total_zones,
        COUNT(DISTINCT lp.id) AS total_lignes,
        COUNT(DISTINCT e.id)  AS total_equipements,
        COUNT(DISTINCT p.id) FILTER (WHERE p.statut='EN_COURS') AS audits_actifs,
        COALESCE(AVG(a.score),0)::int AS score_global,
        COUNT(DISTINCT act.id) FILTER (WHERE act.statut IN ('OUVERTE','EN_COURS') AND act.date_limite::date < NOW()::date) AS actions_retard
      FROM zones z
      LEFT JOIN lignes_production lp ON lp.zone_id=z.id AND lp.is_active=true
      LEFT JOIN equipements e    ON e.zone_id=z.id AND e.is_active=true
      LEFT JOIN planifications p  ON p.equipement_id=e.id
      LEFT JOIN audits a          ON a.planification_id=p.id AND a.statut='CLOTURE'
      LEFT JOIN actions act       ON act.audit_id=a.id
      WHERE z.is_active=true`,
      { type: QueryTypes.SELECT }
    );

    return res.status(200).json({
      zones: tree,
      stats: {
        totalZones:       parseInt(g.total_zones)       || 0,
        totalLignes:      parseInt(g.total_lignes)      || 0,
        totalEquipements: parseInt(g.total_equipements) || 0,
        auditsActifs:     parseInt(g.audits_actifs)     || 0,
        scoreGlobal:      g.score_global,
        actionsRetard:    parseInt(g.actions_retard)    || 0,
      },
    });
  } catch (err) {
    console.error('[carto] getCartographie:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

function mapEq(e) {
  return {
    id:             e.id,
    zoneId:         e.zone_id,
    ligneId:        e.ligne_id,
    name:           e.name,
    identifier:     e.identifier,
    type:           e.type || 'Équipement',
    statut:         e.statut || 'OK',
    description:    e.description,
    sshHost:        e.ssh_host,
    sshUser:        e.ssh_user,
    sshPort:        e.ssh_port,
    lastScore:      e.last_score ? parseInt(e.last_score) : null,
    lastAuditDate:  e.last_audit_date ? new Date(e.last_audit_date).toISOString().slice(0,10) : null,
    criteresSsh:    parseInt(e.criteres_ssh)    || 0,
    sshExecutes:    parseInt(e.ssh_executes)    || 0,
    actionsOuvertes:parseInt(e.actions_ouvertes)|| 0,
  };
}

// ── ZONES CRUD ────────────────────────────────────────────────
const createZone = async (req, res) => {
  try {
    const { name, code, description, color } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: 'Nom requis.' });
    const [rows] = await sequelize.query(
      `INSERT INTO zones(name,code,description,color,is_active,created_at)
       VALUES(:name,:code,:desc,:color,true,NOW()) RETURNING id`,
      { replacements:{name,code:code||null,desc:description||null,color:color||'#10b981'}, type:QueryTypes.INSERT }
    );
    return res.status(201).json({ message:'Zone créée.', id: rows[0]?.id });
  } catch(err){ return res.status(500).json({message:'Erreur.',detail:err.message}); }
};
const updateZone = async (req,res) => {
  try {
    const {name,code,description,color} = req.body;
    await sequelize.query(
      `UPDATE zones SET name=:name,code=:code,description=:desc,color=:color WHERE id=:id`,
      {replacements:{name,code:code||null,desc:description||null,color:color||'#10b981',id:req.params.id},type:QueryTypes.UPDATE}
    );
    return res.status(200).json({message:'Mis à jour.'});
  } catch(err){ return res.status(500).json({message:'Erreur.'}); }
};
const deleteZone = async (req,res) => {
  try {
    await sequelize.query(`UPDATE zones SET is_active=false WHERE id=:id`,
      {replacements:{id:req.params.id},type:QueryTypes.UPDATE});
    return res.status(200).json({message:'Supprimé.'});
  } catch(err){ return res.status(500).json({message:'Erreur.'}); }
};

// ── LIGNES CRUD ───────────────────────────────────────────────
const createLigne = async (req,res) => {
  try {
    const {zone_id,name,code,statut} = req.body;
    if (!zone_id||!name?.trim()) return res.status(400).json({message:'zone_id et name requis.'});
    const [rows] = await sequelize.query(
      `INSERT INTO lignes_production(zone_id,name,code,statut,is_active,created_at)
       VALUES(:zoneId,:name,:code,:statut,true,NOW()) RETURNING id`,
      {replacements:{zoneId:zone_id,name,code:code||null,statut:statut||'ACTIVE'},type:QueryTypes.INSERT}
    );
    return res.status(201).json({message:'Ligne créée.',id:rows[0]?.id});
  } catch(err){ return res.status(500).json({message:'Erreur.',detail:err.message}); }
};
const updateLigne = async (req,res) => {
  try {
    const {name,code,statut} = req.body;
    await sequelize.query(
      `UPDATE lignes_production SET name=:name,code=:code,statut=:statut WHERE id=:id`,
      {replacements:{name,code:code||null,statut:statut||'ACTIVE',id:req.params.id},type:QueryTypes.UPDATE}
    );
    return res.status(200).json({message:'Mis à jour.'});
  } catch(err){ return res.status(500).json({message:'Erreur.'}); }
};
const deleteLigne = async (req,res) => {
  try {
    await sequelize.query(`UPDATE lignes_production SET is_active=false WHERE id=:id`,
      {replacements:{id:req.params.id},type:QueryTypes.UPDATE});
    return res.status(200).json({message:'Supprimé.'});
  } catch(err){ return res.status(500).json({message:'Erreur.'}); }
};

// ── ÉQUIPEMENTS CRUD ──────────────────────────────────────────
const createEquipement = async (req,res) => {
  try {
    const {zone_id,ligne_id,name,identifier,type,description,ssh_host,ssh_user,ssh_port,ssh_key_path} = req.body;
    if (!zone_id||!name?.trim()) return res.status(400).json({message:'zone_id et name requis.'});
    const [rows] = await sequelize.query(
      `INSERT INTO equipements(zone_id,ligne_id,name,identifier,type,description,ssh_host,ssh_user,ssh_port,ssh_key_path,statut,is_active,created_at)
       VALUES(:zoneId,:ligneId,:name,:ident,:type,:desc,:sshHost,:sshUser,:sshPort,:sshKey,'OK',true,NOW()) RETURNING id`,
      {replacements:{
        zoneId:zone_id,ligneId:ligne_id||null,name,ident:identifier||null,
        type:type||'Équipement',desc:description||null,
        sshHost:ssh_host||null,sshUser:ssh_user||null,sshPort:ssh_port||22,sshKey:ssh_key_path||null
      },type:QueryTypes.INSERT}
    );
    return res.status(201).json({message:'Équipement créé.',id:rows[0]?.id});
  } catch(err){ return res.status(500).json({message:'Erreur.',detail:err.message}); }
};
const updateEquipement = async (req,res) => {
  try {
    const {name,identifier,type,description,statut,ssh_host,ssh_user,ssh_port,ssh_key_path,ligne_id} = req.body;
    await sequelize.query(
      `UPDATE equipements SET name=:name,identifier=:ident,type=:type,description=:desc,
       statut=:statut,ssh_host=:sshHost,ssh_user=:sshUser,ssh_port=:sshPort,ssh_key_path=:sshKey,ligne_id=:ligneId
       WHERE id=:id`,
      {replacements:{
        name,ident:identifier||null,type:type||'Équipement',desc:description||null,
        statut:statut||'OK',sshHost:ssh_host||null,sshUser:ssh_user||null,
        sshPort:ssh_port||22,sshKey:ssh_key_path||null,ligneId:ligne_id||null,id:req.params.id
      },type:QueryTypes.UPDATE}
    );
    return res.status(200).json({message:'Mis à jour.'});
  } catch(err){ return res.status(500).json({message:'Erreur.'}); }
};
const deleteEquipement = async (req,res) => {
  try {
    await sequelize.query(`UPDATE equipements SET is_active=false WHERE id=:id`,
      {replacements:{id:req.params.id},type:QueryTypes.UPDATE});
    return res.status(200).json({message:'Supprimé.'});
  } catch(err){ return res.status(500).json({message:'Erreur.'}); }
};

module.exports = {
  getCartographie,
  createZone, updateZone, deleteZone,
  createLigne, updateLigne, deleteLigne,
  createEquipement, updateEquipement, deleteEquipement,
};