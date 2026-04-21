// src/controllers/cartographie.controller.js
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

// ══════════════════════════════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════════════════════════════
async function colExists(table, col) {
  const [r] = await sequelize.query(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_name = :table AND column_name = :col
     ) AS ok`,
    { replacements: { table, col }, type: QueryTypes.SELECT }
  );
  return r.ok === true || r.ok === 't' || r.ok === 'true';
}

async function addColIfMissing(table, col, definition) {
  const exists = await colExists(table, col);
  if (!exists) {
    await sequelize.query(
      `ALTER TABLE "${table}" ADD COLUMN "${col}" ${definition}`,
      { type: QueryTypes.RAW }
    ).catch(err => console.warn(`[carto] ADD COLUMN ${table}.${col}: ${err.message.slice(0, 80)}`));
  }
}

// Ajoute NOW() pour toutes les colonnes timestamp manquantes (snake_case ET camelCase)
async function pushAllTimestamps(table, cols, vals) {
  const pairs = [
    { snake: 'created_at', camel: 'createdAt' },
    { snake: 'updated_at', camel: 'updatedAt' },
  ];
  for (const { snake, camel } of pairs) {
    const hasSnake = await colExists(table, snake);
    const hasCamel = await colExists(table, camel);
    if (hasSnake) { cols.push(snake);         vals.push('NOW()'); }
    if (hasCamel) { cols.push(`"${camel}"`);  vals.push('NOW()'); }
  }
}

// ══════════════════════════════════════════════════════════════
//  MIGRATIONS
// ══════════════════════════════════════════════════════════════
let _migrated = false;

async function runMigrations() {
  if (_migrated) return;
  await addColIfMissing('zones',       'color',       "VARCHAR(30) DEFAULT '#10b981'");
  await addColIfMissing('zones',       'code',        'VARCHAR(50)');
  await addColIfMissing('zones',       'description', 'TEXT');
  await addColIfMissing('equipements', 'is_active',   'BOOLEAN DEFAULT true');
  await addColIfMissing('equipements', 'type',        "VARCHAR(80) DEFAULT 'Équipement'");
  await addColIfMissing('equipements', 'statut',      "VARCHAR(30) DEFAULT 'OK'");
  await addColIfMissing('equipements', 'description', 'TEXT');
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS lignes_production (
      id          SERIAL PRIMARY KEY,
      zone_id     INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
      name        VARCHAR(150) NOT NULL,
      code        VARCHAR(50),
      description TEXT,
      statut      VARCHAR(30) DEFAULT 'ACTIVE',
      is_active   BOOLEAN DEFAULT true,
      created_at  TIMESTAMPTZ DEFAULT NOW()
    )`, { type: QueryTypes.RAW }
  ).catch(e => console.warn('[carto] CREATE lignes_production:', e.message.slice(0, 80)));
  await addColIfMissing('equipements', 'ligne_id', 'INTEGER REFERENCES lignes_production(id) ON DELETE SET NULL');
  _migrated = true;
  console.log('[carto] migrations OK');
}

// ══════════════════════════════════════════════════════════════
//  GET /cartographie
// ══════════════════════════════════════════════════════════════
const getCartographie = async (req, res) => {
  try {
    await runMigrations().catch(err => {
      console.warn('[carto] migrations partial:', err.message);
      _migrated = false;
    });

    const [eqIsActive, zIsActive, eqLigneId, eqType, eqStatut] = await Promise.all([
      colExists('equipements', 'is_active'),
      colExists('zones',       'is_active'),
      colExists('equipements', 'ligne_id'),
      colExists('equipements', 'type'),
      colExists('equipements', 'statut'),
    ]);

    const eqActiveJoin  = eqIsActive ? 'AND e.is_active = true'   : '';
    const zActiveWhere  = zIsActive  ? 'WHERE z.is_active = true' : 'WHERE true';
    const eqActiveWhere = eqIsActive ? 'WHERE e.is_active = true' : 'WHERE true';
    const eqLigneCol    = eqLigneId  ? 'e.ligne_id,'              : 'NULL AS ligne_id,';
    const eqLigneOrder  = eqLigneId  ? 'e.ligne_id NULLS LAST,'  : '';
    const eqTypeCol     = eqType     ? "COALESCE(e.type,'Équipement') AS type,"  : "'Équipement' AS type,";
    const eqStatutCol   = eqStatut   ? "COALESCE(e.statut,'OK')  AS statut,"    : "'OK' AS statut,";

    const zones = await sequelize.query(`
      SELECT
        z.id,
        z.name,
        COALESCE(z.code, '')         AS code,
        COALESCE(z.description, '')  AS description,
        COALESCE(z.color,'#10b981')  AS color,
        COALESCE(
          (SELECT AVG(a2.score)::int
           FROM planifications p2
           JOIN audits a2     ON a2.planification_id = p2.id AND a2.statut = 'CLOTURE'
           JOIN equipements e2 ON e2.id = p2.equipement_id AND e2.zone_id = z.id
          ), 0
        )                            AS score_moyen,
        COUNT(DISTINCT p.id) FILTER (WHERE p.statut NOT IN ('ANNULE'))  AS total_missions,
        COUNT(DISTINCT p.id) FILTER (WHERE p.statut = 'EN_COURS')       AS missions_actives,
        COUNT(DISTINCT e.id)                                             AS nb_equipements
      FROM zones z
      LEFT JOIN equipements   e ON e.zone_id = z.id ${eqActiveJoin}
      LEFT JOIN planifications p ON p.equipement_id = e.id
      ${zActiveWhere}
      GROUP BY z.id
      ORDER BY z.name
    `, { type: QueryTypes.SELECT });

    let lignes = [];
    try {
      const eqLigneJoin   = eqLigneId ? `LEFT JOIN equipements e ON e.ligne_id = lp.id ${eqActiveJoin}` : '';
      const scoreSubWhere = eqLigneId ? 'WHERE e3.ligne_id = lp.id' : 'WHERE false';
      lignes = await sequelize.query(`
        SELECT
          lp.id, lp.zone_id, lp.name,
          COALESCE(lp.code,'')         AS code,
          COALESCE(lp.statut,'ACTIVE') AS statut,
          COUNT(DISTINCT e.id)         AS nb_equipements,
          COALESCE(
            (SELECT AVG(a2.score)::int
             FROM equipements e3
             JOIN planifications p3 ON p3.equipement_id = e3.id
             JOIN audits a2         ON a2.planification_id = p3.id AND a2.statut = 'CLOTURE'
             ${scoreSubWhere}
            ), 0
          )                            AS score_moyen,
          COUNT(DISTINCT p.id) FILTER (WHERE p.statut = 'EN_COURS') AS missions_actives,
          (SELECT a_last.id
           FROM equipements e_last
           JOIN planifications p_last ON p_last.equipement_id = e_last.id
           JOIN audits a_last         ON a_last.planification_id = p_last.id
           WHERE e_last.ligne_id = lp.id
           ORDER BY a_last.completed_at DESC NULLS LAST, a_last.id DESC
           LIMIT 1
          ) AS last_audit_id,
          (SELECT a_last.score
           FROM equipements e_last
           JOIN planifications p_last ON p_last.equipement_id = e_last.id
           JOIN audits a_last         ON a_last.planification_id = p_last.id
           WHERE e_last.ligne_id = lp.id
           ORDER BY a_last.completed_at DESC NULLS LAST, a_last.id DESC
           LIMIT 1
          ) AS last_audit_score,
          (SELECT a_last.statut
           FROM equipements e_last
           JOIN planifications p_last ON p_last.equipement_id = e_last.id
           JOIN audits a_last         ON a_last.planification_id = p_last.id
           WHERE e_last.ligne_id = lp.id
           ORDER BY a_last.completed_at DESC NULLS LAST, a_last.id DESC
           LIMIT 1
          ) AS last_audit_statut,
          (SELECT a_last.type_audit
           FROM equipements e_last
           JOIN planifications p_last ON p_last.equipement_id = e_last.id
           JOIN audits a_last         ON a_last.planification_id = p_last.id
           WHERE e_last.ligne_id = lp.id
           ORDER BY a_last.completed_at DESC NULLS LAST, a_last.id DESC
           LIMIT 1
          ) AS last_audit_type,
          (SELECT a_last.completed_at
           FROM equipements e_last
           JOIN planifications p_last ON p_last.equipement_id = e_last.id
           JOIN audits a_last         ON a_last.planification_id = p_last.id
           WHERE e_last.ligne_id = lp.id
           ORDER BY a_last.completed_at DESC NULLS LAST, a_last.id DESC
           LIMIT 1
          ) AS last_audit_date,
          (SELECT u.name
           FROM equipements e_last
           JOIN planifications p_last ON p_last.equipement_id = e_last.id
           JOIN audits a_last         ON a_last.planification_id = p_last.id
           JOIN users u               ON u.id = a_last.auditeur_id
           WHERE e_last.ligne_id = lp.id
           ORDER BY a_last.completed_at DESC NULLS LAST, a_last.id DESC
           LIMIT 1
          ) AS last_audit_auditeur,
          (SELECT COUNT(DISTINCT a_cnt.id)
           FROM equipements e_cnt
           JOIN planifications p_cnt ON p_cnt.equipement_id = e_cnt.id
           JOIN audits a_cnt         ON a_cnt.planification_id = p_cnt.id
           WHERE e_cnt.ligne_id = lp.id
          ) AS total_audits,
          (SELECT COUNT(DISTINCT act.id)
           FROM equipements e_act
           JOIN planifications p_act ON p_act.equipement_id = e_act.id
           JOIN audits a_act         ON a_act.planification_id = p_act.id
           JOIN actions act          ON act.audit_id = a_act.id
           WHERE e_act.ligne_id = lp.id
             AND act.statut IN ('OUVERTE','EN_COURS')
             AND NOT act.is_ignored
          ) AS actions_ouvertes,
          (SELECT p_next.date_planifiee
           FROM equipements e_next
           JOIN planifications p_next ON p_next.equipement_id = e_next.id
           WHERE e_next.ligne_id = lp.id
             AND p_next.date_planifiee >= NOW()
             AND p_next.statut NOT IN ('ANNULE','TERMINE')
           ORDER BY p_next.date_planifiee ASC
           LIMIT 1
          ) AS next_audit_date
        FROM lignes_production lp
        ${eqLigneJoin}
        LEFT JOIN planifications p ON p.equipement_id = e.id
        WHERE lp.is_active = true
        GROUP BY lp.id
        ORDER BY lp.zone_id, lp.name
      `, { type: QueryTypes.SELECT });
    } catch (err) {
      console.warn('[carto] lignes skip:', err.message.slice(0, 80));
    }

    const equipements = await sequelize.query(`
      SELECT
        e.id, e.zone_id,
        ${eqLigneCol}
        e.name,
        COALESCE(e.identifier,'') AS identifier,
        ${eqTypeCol}
        ${eqStatutCol}
        e.description,
        e.ssh_host, e.ssh_user, e.ssh_port,
        (SELECT a.score FROM planifications p2
         JOIN audits a ON a.planification_id = p2.id AND a.statut = 'CLOTURE'
         WHERE p2.equipement_id = e.id ORDER BY a.id DESC LIMIT 1
        ) AS last_score,
        (SELECT p2.date_planifiee FROM planifications p2
         JOIN audits a ON a.planification_id = p2.id AND a.statut = 'CLOTURE'
         WHERE p2.equipement_id = e.id ORDER BY a.id DESC LIMIT 1
        ) AS last_audit_date,
        (SELECT COUNT(*) FROM planifications p3
         JOIN checklists cl ON cl.id = p3.checklist_id
         JOIN criteres c    ON c.checklist_id = cl.id
         WHERE p3.equipement_id = e.id AND c.mode_verification = 'SSH'
        ) AS criteres_ssh,
        (SELECT COUNT(*) FROM planifications p3
         JOIN audits a3          ON a3.planification_id = p3.id AND a3.statut = 'CLOTURE'
         JOIN checklists cl      ON cl.id = p3.checklist_id
         JOIN criteres c         ON c.checklist_id = cl.id
         JOIN resultats_audit ra ON ra.critere_id = c.id AND ra.audit_id = a3.id
         WHERE p3.equipement_id = e.id AND ra.mode_saisie = 'SSH'
        ) AS ssh_executes,
        (SELECT COUNT(*) FROM planifications p4
         JOIN audits a4   ON a4.planification_id = p4.id
         JOIN actions act ON act.audit_id = a4.id
         WHERE p4.equipement_id = e.id AND act.statut IN ('OUVERTE','EN_COURS')
        ) AS actions_ouvertes
      FROM equipements e
      ${eqActiveWhere}
      ORDER BY e.zone_id, ${eqLigneOrder} e.name
    `, { type: QueryTypes.SELECT });

    const tree = zones.map(z => ({
      id:              z.id,
      name:            z.name,
      code:            z.code,
      description:     z.description,
      color:           z.color || '#10b981',
      scoreMoyen:      parseInt(z.score_moyen)      || 0,
      totalMissions:   parseInt(z.total_missions)   || 0,
      missionsActives: parseInt(z.missions_actives) || 0,
      nbEquipements:   parseInt(z.nb_equipements)   || 0,
      lignes: lignes
        .filter(l => parseInt(l.zone_id) === z.id)
        .map(l => ({
          id:              l.id,
          zoneId:          parseInt(l.zone_id),
          name:            l.name,
          code:            l.code,
          statut:          l.statut,
          scoreMoyen:      parseInt(l.score_moyen)      || 0,
          nbEquipements:   parseInt(l.nb_equipements)   || 0,
          missionsActives: parseInt(l.missions_actives) || 0,
          totalAudits:     parseInt(l.total_audits)     || 0,
          actionsOuvertes: parseInt(l.actions_ouvertes) || 0,
          lastAudit: l.last_audit_id ? {
            id:       l.last_audit_id,
            score:    l.last_audit_score !== null ? parseInt(l.last_audit_score) : null,
            statut:   l.last_audit_statut  || null,
            type:     l.last_audit_type    || null,
            date:     l.last_audit_date    ? new Date(l.last_audit_date).toISOString().slice(0, 10) : null,
            auditeur: l.last_audit_auditeur || null,
          } : null,
          nextAuditDate: l.next_audit_date
            ? new Date(l.next_audit_date).toISOString().slice(0, 10)
            : null,
          equipements: equipements
            .filter(e => e.ligne_id && parseInt(e.ligne_id) === l.id)
            .map(mapEq),
        })),
      equipementsSansLigne: equipements
        .filter(e => parseInt(e.zone_id) === z.id && !e.ligne_id)
        .map(mapEq),
    }));

    const [g] = await sequelize.query(`
      SELECT
        COUNT(DISTINCT z.id)  AS total_zones,
        COUNT(DISTINCT e.id)  AS total_equipements,
        COUNT(DISTINCT p.id)  FILTER (WHERE p.statut = 'EN_COURS') AS audits_actifs,
        COALESCE(
          (SELECT AVG(a2.score)::int FROM audits a2 WHERE a2.statut = 'CLOTURE'), 0
        )                     AS score_global,
        (SELECT COUNT(*) FROM actions act2
         WHERE act2.statut IN ('OUVERTE','EN_COURS')
           AND act2.date_limite IS NOT NULL
           AND act2.date_limite::date < NOW()::date
        )                     AS actions_retard
      FROM zones z
      LEFT JOIN equipements   e ON e.zone_id = z.id ${eqActiveJoin}
      LEFT JOIN planifications p ON p.equipement_id = e.id
      ${zActiveWhere}
    `, { type: QueryTypes.SELECT });

    let totalLignes = 0;
    try {
      const [lc] = await sequelize.query(
        `SELECT COUNT(*) AS n FROM lignes_production WHERE is_active = true`,
        { type: QueryTypes.SELECT }
      );
      totalLignes = parseInt(lc.n) || 0;
    } catch (_) {}

    return res.status(200).json({
      zones: tree,
      stats: {
        totalZones:       parseInt(g.total_zones)       || 0,
        totalLignes,
        totalEquipements: parseInt(g.total_equipements) || 0,
        auditsActifs:     parseInt(g.audits_actifs)     || 0,
        scoreGlobal:      parseInt(g.score_global)      || 0,
        actionsRetard:    parseInt(g.actions_retard)    || 0,
      },
    });

  } catch (err) {
    console.error('[carto] getCartographie ERROR:', err.message);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

function mapEq(e) {
  return {
    id:              e.id,
    zoneId:          parseInt(e.zone_id),
    ligneId:         e.ligne_id ? parseInt(e.ligne_id) : null,
    name:            e.name,
    identifier:      e.identifier   || '',
    type:            e.type         || 'Équipement',
    statut:          e.statut       || 'OK',
    description:     e.description  || null,
    sshHost:         e.ssh_host     || null,
    sshUser:         e.ssh_user     || null,
    sshPort:         parseInt(e.ssh_port) || 22,
    lastScore:       e.last_score      ? parseInt(e.last_score)  : null,
    lastAuditDate:   e.last_audit_date ? new Date(e.last_audit_date).toISOString().slice(0, 10) : null,
    criteresSsh:     parseInt(e.criteres_ssh)     || 0,
    sshExecutes:     parseInt(e.ssh_executes)     || 0,
    actionsOuvertes: parseInt(e.actions_ouvertes) || 0,
  };
}

// ══════════════════════════════════════════════════════════════
//  ZONES CRUD
//  Gère snake_case (created_at) ET camelCase Sequelize ("createdAt")
// ══════════════════════════════════════════════════════════════
const createZone = async (req, res) => {
  try {
    await runMigrations().catch(() => {});
    const { name, code, description, color } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: 'Nom requis.' });

    const hasIsActive = await colExists('zones', 'is_active');
    const cols   = ['name', 'code', 'description', 'color'];
    const vals   = [':name', ':code', ':desc', ':color'];
    const params = { name, code: code || null, desc: description || null, color: color || '#10b981' };

    if (hasIsActive) { cols.push('is_active'); vals.push('true'); }
    // Ajoute tous les timestamps (created_at/createdAt + updated_at/updatedAt)
    await pushAllTimestamps('zones', cols, vals);

    const sql = `INSERT INTO zones(${cols.join(',')}) VALUES(${vals.join(',')}) RETURNING id`;
    const [rows] = await sequelize.query(sql, { replacements: params, type: QueryTypes.INSERT });
    return res.status(201).json({ message: 'Zone créée.', id: rows[0]?.id });
  } catch (err) {
    console.error('[carto] createZone:', err.message);
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
};

const updateZone = async (req, res) => {
  try {
    const { name, code, description, color } = req.body;
    await sequelize.query(
      `UPDATE zones SET name=:name, code=:code, description=:desc, color=:color WHERE id=:id`,
      { replacements: { name, code: code || null, desc: description || null, color: color || '#10b981', id: req.params.id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Mis à jour.' });
  } catch (err) { return res.status(500).json({ message: 'Erreur.', detail: err.message }); }
};

const deleteZone = async (req, res) => {
  try {
    const hasIsActive = await colExists('zones', 'is_active');
    if (hasIsActive) {
      await sequelize.query(`UPDATE zones SET is_active=false WHERE id=:id`,
        { replacements: { id: req.params.id }, type: QueryTypes.UPDATE });
    } else {
      await sequelize.query(`DELETE FROM zones WHERE id=:id`,
        { replacements: { id: req.params.id }, type: QueryTypes.DELETE });
    }
    return res.status(200).json({ message: 'Supprimé.' });
  } catch (err) { return res.status(500).json({ message: 'Erreur.', detail: err.message }); }
};

// ══════════════════════════════════════════════════════════════
//  LIGNES CRUD  — created_at existe dans lignes_production (créée par nous)
// ══════════════════════════════════════════════════════════════
const createLigne = async (req, res) => {
  try {
    await runMigrations().catch(() => {});
    const { zone_id, name, code, statut } = req.body;
    if (!zone_id || !name?.trim()) return res.status(400).json({ message: 'zone_id et name requis.' });
    const [rows] = await sequelize.query(
      `INSERT INTO lignes_production(zone_id,name,code,statut,is_active,created_at)
       VALUES(:zoneId,:name,:code,:statut,true,NOW()) RETURNING id`,
      { replacements: { zoneId: zone_id, name, code: code || null, statut: statut || 'ACTIVE' }, type: QueryTypes.INSERT }
    );
    return res.status(201).json({ message: 'Ligne créée.', id: rows[0]?.id });
  } catch (err) {
    console.error('[carto] createLigne:', err.message);
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
};

const updateLigne = async (req, res) => {
  try {
    const { name, code, statut } = req.body;
    await sequelize.query(
      `UPDATE lignes_production SET name=:name, code=:code, statut=:statut WHERE id=:id`,
      { replacements: { name, code: code || null, statut: statut || 'ACTIVE', id: req.params.id }, type: QueryTypes.UPDATE }
    );
    return res.status(200).json({ message: 'Mis à jour.' });
  } catch (err) { return res.status(500).json({ message: 'Erreur.', detail: err.message }); }
};

const deleteLigne = async (req, res) => {
  try {
    await sequelize.query(`UPDATE lignes_production SET is_active=false WHERE id=:id`,
      { replacements: { id: req.params.id }, type: QueryTypes.UPDATE });
    return res.status(200).json({ message: 'Supprimé.' });
  } catch (err) { return res.status(500).json({ message: 'Erreur.', detail: err.message }); }
};

// ══════════════════════════════════════════════════════════════
//  ÉQUIPEMENTS CRUD
//  Gère snake_case (created_at) ET camelCase Sequelize ("createdAt")
// ══════════════════════════════════════════════════════════════
const createEquipement = async (req, res) => {
  try {
    await runMigrations().catch(() => {});
    const { zone_id, ligne_id, name, identifier, type, description, ssh_host, ssh_user, ssh_port, ssh_key_path } = req.body;
    if (!zone_id || !name?.trim()) return res.status(400).json({ message: 'zone_id et name requis.' });

    const hasSshKeyPath = await colExists('equipements', 'ssh_key_path');

    const cols   = ['zone_id','ligne_id','name','identifier','type','description','ssh_host','ssh_user','ssh_port','statut','is_active'];
    const vals   = [':zoneId',':ligneId',':name',':ident',':type',':desc',':sshHost',':sshUser',':sshPort',"'OK'",'true'];
    const params = {
      zoneId:  zone_id,
      ligneId: ligne_id || null,
      name,
      ident:   identifier || null,
      type:    type || 'Équipement',
      desc:    description || null,
      sshHost: ssh_host || null,
      sshUser: ssh_user || null,
      sshPort: ssh_port || 22,
    };

    if (hasSshKeyPath) {
      cols.push('ssh_key_path');
      vals.push(':sshKey');
      params.sshKey = ssh_key_path || null;
    }

    // Ajoute tous les timestamps (created_at/createdAt + updated_at/updatedAt)
    await pushAllTimestamps('equipements', cols, vals);

    const sql = `INSERT INTO equipements(${cols.join(',')}) VALUES(${vals.join(',')}) RETURNING id`;
    const [rows] = await sequelize.query(sql, { replacements: params, type: QueryTypes.INSERT });
    return res.status(201).json({ message: 'Équipement créé.', id: rows[0]?.id });
  } catch (err) {
    console.error('[carto] createEquipement:', err.message);
    return res.status(500).json({ message: 'Erreur.', detail: err.message });
  }
};

const updateEquipement = async (req, res) => {
  try {
    const { name, identifier, type, description, statut, ssh_host, ssh_user, ssh_port, ssh_key_path, ligne_id } = req.body;
    const hasSshKeyPath = await colExists('equipements', 'ssh_key_path');

    let sql = `UPDATE equipements SET
      name=:name, identifier=:ident, type=:type, description=:desc,
      statut=:statut, ssh_host=:sshHost, ssh_user=:sshUser,
      ssh_port=:sshPort, ligne_id=:ligneId`;

    const params = {
      name, ident: identifier || null, type: type || 'Équipement',
      desc: description || null, statut: statut || 'OK',
      sshHost: ssh_host || null, sshUser: ssh_user || null,
      sshPort: ssh_port || 22, ligneId: ligne_id || null,
      id: req.params.id,
    };

    if (hasSshKeyPath) { sql += ', ssh_key_path=:sshKey'; params.sshKey = ssh_key_path || null; }
    sql += ' WHERE id=:id';

    await sequelize.query(sql, { replacements: params, type: QueryTypes.UPDATE });
    return res.status(200).json({ message: 'Mis à jour.' });
  } catch (err) { return res.status(500).json({ message: 'Erreur.', detail: err.message }); }
};

const deleteEquipement = async (req, res) => {
  try {
    await sequelize.query(`UPDATE equipements SET is_active=false WHERE id=:id`,
      { replacements: { id: req.params.id }, type: QueryTypes.UPDATE });
    return res.status(200).json({ message: 'Supprimé.' });
  } catch (err) { return res.status(500).json({ message: 'Erreur.', detail: err.message }); }
};

module.exports = {
  getCartographie,
  createZone,       updateZone,       deleteZone,
  createLigne,      updateLigne,      deleteLigne,
  createEquipement, updateEquipement, deleteEquipement,
};