// src/controllers/ssh_execution.controller.js
// ─────────────────────────────────────────────────────────────
//  ✅ CORRECTIONS :
//  - JSON.parse protégé contre les valeurs non-JSON (ssh://...)
//  - runSSHCritere accepte MANAGER et AUDITEUR
//  - Meilleure gestion d'erreur sur evaluerResultat
// ─────────────────────────────────────────────────────────────
const { NodeSSH }    = require('node-ssh');
const sequelize      = require('../config/database');
const { QueryTypes } = require('sequelize');
const fs             = require('fs');
const path           = require('path');

// ══════════════════════════════════════════════════════════════
//  CACHE DE SESSIONS — une connexion par audit, 30 min max
// ══════════════════════════════════════════════════════════════
const sessions = new Map();

setInterval(() => {
  const limit = Date.now() - 30 * 60 * 1000;
  for (const [auditId, s] of sessions.entries()) {
    if (s.connectedAt < limit) {
      try { s.ssh.dispose(); } catch {}
      sessions.delete(auditId);
      console.log(`[SSH] Session expirée — audit ${auditId}`);
    }
  }
}, 5 * 60 * 1000);

// ── Créer ou réutiliser une session SSH ───────────────────────
async function getOrCreateSession(auditId, equipementId, overrideHost, overrideUser, overridePort, password) {
  if (sessions.has(parseInt(auditId))) {
    const s = sessions.get(parseInt(auditId));
    if (s.ssh.isConnected()) return s;
    sessions.delete(parseInt(auditId));
  }

  let sshHost, sshUser, sshPort, sshKeyPath;

  if (equipementId) {
    const [eq] = await sequelize.query(`
      SELECT ssh_host, ssh_user, ssh_port, ssh_key_path, ip_address
      FROM equipements WHERE id = :equipementId
    `, { replacements: { equipementId }, type: QueryTypes.SELECT });

    if (eq) {
      sshHost    = eq.ssh_host || eq.ip_address;
      sshUser    = eq.ssh_user || 'auditeur';
      sshPort    = eq.ssh_port || 2222;
      sshKeyPath = eq.ssh_key_path;
    }
  }

  sshHost = overrideHost || sshHost;
  sshUser = overrideUser || sshUser || 'auditeur';
  sshPort = parseInt(overridePort) || parseInt(sshPort) || 2222;

  if (!sshHost) {
    throw new Error('Adresse SSH introuvable. Configurez ssh_host sur l\'équipement ou passez host dans le body.');
  }

  const ssh    = new NodeSSH();
  const config = { host: sshHost, port: sshPort, username: sshUser, readyTimeout: 10000, keepaliveInterval: 30000 };

  if (sshKeyPath && fs.existsSync(sshKeyPath)) {
    config.privateKeyPath = sshKeyPath;
  } else {
    const defaultKey = path.join(process.env.HOME || process.env.USERPROFILE || '', '.ssh', 'id_rsa');
    if (fs.existsSync(defaultKey)) {
      config.privateKeyPath = defaultKey;
    } else if (password) {
      config.password = password;
    } else {
      throw new Error('Aucune méthode d\'authentification SSH disponible (mot de passe ou clé privée requis).');
    }
  }

  await ssh.connect(config);

  let sessionId = null;
  try {
    const auditInfo = await sequelize.query(
      `SELECT a.auditeur_id FROM audits a WHERE a.id = :auditId`,
      { replacements: { auditId }, type: QueryTypes.SELECT }
    );
    const auditeurId = auditInfo[0]?.auditeur_id || null;

    const result = await sequelize.query(`
      INSERT INTO ssh_sessions (audit_id, equipement_id, auditeur_id, ssh_host, status, connected_at)
      VALUES (:auditId, :equipementId, :auditeurId, :sshHost, 'CONNECTED', NOW())
      RETURNING id
    `, {
      replacements: { auditId, equipementId: equipementId || null, auditeurId, sshHost },
      type: QueryTypes.INSERT,
    });
    sessionId = result[0]?.[0]?.id ?? result[0]?.id;
  } catch (e) {
    console.warn('[SSH] Impossible d\'enregistrer dans ssh_sessions:', e.message);
  }

  const session = { ssh, host: sshHost, sessionId, connectedAt: Date.now() };
  sessions.set(parseInt(auditId), session);
  console.log(`[SSH] Connecté → audit ${auditId} @ ${sshHost}:${sshPort} (user: ${sshUser})`);
  return session;
}

// ── ✅ CORRIGÉ : Évaluer si la sortie correspond au résultat attendu ──
// Protégé contre les valeurs non-JSON (ex: "ssh://isra..." renvoyées par erreur)
function evaluerResultat(stdout, stderr, expected) {
  // ✅ Protéger contre les valeurs non-string
  let output = '';
  try {
    if (typeof stdout === 'string') {
      output = stdout.trim();
    } else if (stdout !== null && stdout !== undefined) {
      // Si stdout est déjà un objet/autre chose, convertir en string
      output = String(stdout).trim();
    }
  } catch {
    output = '';
  }

  // ✅ Protéger contre les expected non-JSON (ssh://, http://, etc.)
  let exp = '';
  try {
    if (typeof expected === 'string') {
      exp = expected.trim().toLowerCase();
    }
  } catch {
    exp = '';
  }

  if (!exp) return { conforme: output.length > 0, raison: 'Commande exécutée sans erreur' };

  const outLower = output.toLowerCase();
  const conforme = outLower.includes(exp)
    || output === (expected || '').trim()
    || (exp.startsWith('<') && !isNaN(parseFloat(output)) && parseFloat(output) < parseFloat(exp.slice(1)))
    || (exp.startsWith('>') && !isNaN(parseFloat(output)) && parseFloat(output) > parseFloat(exp.slice(1)));

  return {
    conforme,
    raison: conforme
      ? `Conforme : "${output.slice(0, 150)}"`
      : `Non conforme. Attendu "${expected}" — Obtenu "${output.slice(0, 150)}"`,
  };
}

// ✅ Helper pour parser en sécurité un résultat JSON ou texte brut
function safeParseResult(value) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  // Si ça commence par { ou [ → tenter JSON
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try { return JSON.parse(trimmed); } catch {}
  }
  // Sinon retourner tel quel (texte brut, ssh://, etc.)
  return trimmed;
}

// ══════════════════════════════════════════════════════════════
//  POST /planification/audit/:auditId/critere/:critereId/ssh-run
//  ✅ MANAGER et AUDITEUR peuvent appeler cette route
// ══════════════════════════════════════════════════════════════
const runSSHCritere = async (req, res) => {
  const { auditId, critereId } = req.params;
  const { host, port, username, password } = req.body;

  try {
    // ✅ Récupérer critère + équipement
    // La jointure passe par resultats_audit → si l'audit n'est pas encore démarré, retourne 404
    const [critere] = await sequelize.query(`
      SELECT
        cr.id, cr.libelle,
        COALESCE(cr.ssh_command, '')   AS ssh_command,
        COALESCE(cr.ssh_expected, '')  AS ssh_expected,
        COALESCE(cr.mode_verification, 'MANUEL') AS mode_verification,
        e.id   AS equipement_id,
        COALESCE(e.ssh_host, e.ip_address) AS eq_host,
        e.ssh_user, e.ssh_port, e.ssh_key_path
      FROM resultats_audit ra
      JOIN criteres cr ON cr.id = ra.critere_id
      JOIN audits a ON a.id = ra.audit_id
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      WHERE ra.audit_id = :auditId AND cr.id = :critereId
      LIMIT 1
    `, { replacements: { auditId, critereId }, type: QueryTypes.SELECT });

    if (!critere) {
      return res.status(404).json({
        message: 'Critère introuvable. Vérifiez que l\'audit a bien été démarré (POST /planification/:id/lancer).',
        hint:    'Le critère doit exister dans resultats_audit — démarrez d\'abord l\'audit.',
      });
    }

    if (!critere.ssh_command) {
      return res.status(400).json({ message: 'Aucune commande SSH définie pour ce critère.' });
    }

    // Connexion SSH
    const start = Date.now();
    let session;
    try {
      session = await getOrCreateSession(parseInt(auditId), critere.equipement_id, host, username, port, password);
    } catch (connErr) {
      console.error('[SSH] Connexion échouée:', connErr.message);
      return res.status(503).json({
        message:      `Connexion SSH impossible : ${connErr.message}`,
        mode_degrade: true,
      });
    }

    // Exécuter la commande
    let stdout = '', stderr = '';
    try {
      const result = await session.ssh.execCommand(critere.ssh_command, { timeout: 15000 });
      stdout = result.stdout || '';
      stderr = result.stderr || '';
    } catch (execErr) {
      return res.status(500).json({ message: 'Erreur exécution SSH.', detail: execErr.message, mode_degrade: true });
    }

    const elapsed              = Date.now() - start;
    const { conforme, raison } = evaluerResultat(stdout, stderr, critere.ssh_expected);
    const valeur               = conforme ? 'CONFORME' : 'NON_CONFORME';

    // Sauvegarder dans resultats_audit
    await sequelize.query(`
      UPDATE resultats_audit
      SET reponse         = :valeur,
          commentaire     = :commentaire,
          ssh_output      = :sshOutput,
          ssh_verified_at = NOW(),
          mode_saisie     = 'SSH',
          updated_at = NOW()
      WHERE audit_id = :auditId AND critere_id = :critereId
    `, {
      replacements: {
        valeur,
        commentaire: raison,
        sshOutput:   stdout.slice(0, 2000),
        auditId:     parseInt(auditId),
        critereId:   parseInt(critereId),
      },
      type: QueryTypes.UPDATE,
    });

    // Notification WebSocket au manager
    try {
      const [info] = await sequelize.query(
        `SELECT p.manager_id FROM audits a JOIN planifications p ON p.id=a.planification_id WHERE a.id=:auditId`,
        { replacements: { auditId }, type: QueryTypes.SELECT }
      );
      if (info && req.app.get('emitToUser')) {
        req.app.get('emitToUser')(info.manager_id, 'ssh:result', {
          auditId: parseInt(auditId), critereId: parseInt(critereId),
          conforme, valeur, elapsed,
        });
      }
    } catch {}

    return res.status(200).json({
      critereId: parseInt(critereId),
      command:   critere.ssh_command,
      expected:  critere.ssh_expected,
      stdout:    stdout.slice(0, 500),
      stderr:    stderr.slice(0, 200),
      conforme, valeur, raison, elapsed,
      host:      session.host,
    });

  } catch (err) {
    console.error('[runSSHCritere]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
//  POST /planification/audit/:auditId/ssh-run-all
//  ✅ Déclenché automatiquement après le scan QR + lancement audit
// ══════════════════════════════════════════════════════════════
const runSSHAll = async (req, res) => {
  const { auditId } = req.params;
  const { host, port, username, password } = req.body;

  try {
    const criteres = await sequelize.query(`
      SELECT cr.id, cr.libelle,
             COALESCE(cr.ssh_command,'')  AS ssh_command,
             COALESCE(cr.ssh_expected,'') AS ssh_expected,
             e.id AS equipement_id,
             COALESCE(e.ssh_host, e.ip_address) AS eq_host,
             e.ssh_user, e.ssh_port, e.ssh_key_path
      FROM resultats_audit ra
      JOIN criteres cr ON cr.id = ra.critere_id
      JOIN audits a ON a.id = ra.audit_id
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      WHERE ra.audit_id = :auditId
        AND cr.ssh_command IS NOT NULL AND cr.ssh_command != ''
        AND cr.mode_verification = 'SSH'
    `, { replacements: { auditId }, type: QueryTypes.SELECT });

    if (!criteres.length) {
      return res.status(200).json({ message: 'Aucun critère SSH.', resultats: [] });
    }

    // Une seule connexion SSH
    let session;
    try {
      session = await getOrCreateSession(parseInt(auditId), criteres[0].equipement_id, host, username, port, password);
    } catch (connErr) {
      return res.status(503).json({
        message:      `Connexion SSH impossible : ${connErr.message}`,
        mode_degrade: true,
      });
    }

    // Tous les critères SSH en parallèle
    const resultats = await Promise.allSettled(criteres.map(async (cr) => {
      const start  = Date.now();
      const result = await session.ssh.execCommand(cr.ssh_command, { timeout: 15000 });
      const { conforme, raison } = evaluerResultat(result.stdout, result.stderr, cr.ssh_expected);

      await sequelize.query(`
        UPDATE resultats_audit
        SET reponse         = :valeur,
            commentaire     = :commentaire,
            ssh_output      = :sshOutput,
            ssh_verified_at = NOW(),
            mode_saisie     = 'SSH',
            updated_at = NOW()
        WHERE audit_id = :auditId AND critere_id = :critereId
      `, {
        replacements: {
          valeur:      conforme ? 'CONFORME' : 'NON_CONFORME',
          commentaire: raison,
          sshOutput:   (result.stdout || '').slice(0, 2000),
          auditId:     parseInt(auditId),
          critereId:   cr.id,
        },
        type: QueryTypes.UPDATE,
      });

      return { critereId: cr.id, libelle: cr.libelle, conforme, raison, elapsed: Date.now() - start };
    }));

    const summary = resultats.map(r =>
      r.status === 'fulfilled'
        ? r.value
        : { critereId: null, conforme: false, raison: r.reason?.message }
    );
    const nbOk = summary.filter(r => r.conforme).length;

    // Mettre à jour statut session
    if (session.sessionId) {
      await sequelize.query(
        `UPDATE ssh_sessions SET disconnected_at=NOW(), status='COMPLETED' WHERE id=:id`,
        { replacements: { id: session.sessionId }, type: QueryTypes.UPDATE }
      ).catch(() => {});
    }

    return res.status(200).json({
      message:   `${nbOk} conformes, ${criteres.length - nbOk} non conformes sur ${criteres.length} critères SSH.`,
      resultats: summary,
      host:      session.host,
    });

  } catch (err) {
    console.error('[runSSHAll]', err);
    return res.status(500).json({ message: 'Connexion SSH échouée.', detail: err.message, mode_degrade: true });
  }
};

// ══════════════════════════════════════════════════════════════
//  POST /ssh/test
// ══════════════════════════════════════════════════════════════
const testSSH = async (req, res) => {
  const { host, port, username, password, equipement_id } = req.body;

  let sshHost = host, sshUser = username, sshPort = parseInt(port) || 2222, sshKeyPath = null;

  if (equipement_id) {
    try {
      const [eq] = await sequelize.query(
        `SELECT ssh_host, ssh_user, ssh_port, ssh_key_path, ip_address FROM equipements WHERE id=:id`,
        { replacements: { id: equipement_id }, type: QueryTypes.SELECT }
      );
      if (eq) {
        sshHost    = host     || eq.ssh_host || eq.ip_address;
        sshUser    = username || eq.ssh_user || 'auditeur';
        sshPort    = port     || eq.ssh_port || 2222;
        sshKeyPath = eq.ssh_key_path;
      }
    } catch {}
  }

  if (!sshHost) return res.status(400).json({ message: 'host requis (ou equipement_id avec ssh_host configuré).' });

  const ssh   = new NodeSSH();
  const start = Date.now();
  try {
    const config = { host: sshHost, port: sshPort, username: sshUser || 'auditeur', readyTimeout: 8000 };
    if (sshKeyPath && fs.existsSync(sshKeyPath)) {
      config.privateKeyPath = sshKeyPath;
    } else {
      const defaultKey = path.join(process.env.HOME || process.env.USERPROFILE || '', '.ssh', 'id_rsa');
      if (fs.existsSync(defaultKey)) config.privateKeyPath = defaultKey;
      else if (password) config.password = password;
      else return res.status(400).json({ message: 'Mot de passe ou clé SSH requis.' });
    }

    await ssh.connect(config);
    const result = await ssh.execCommand('echo "OK" && uname -a', { timeout: 5000 });
    ssh.dispose();

    return res.status(200).json({
      success: true, host: sshHost, user: sshUser,
      output:  result.stdout || 'Connexion établie',
      elapsed: Date.now() - start,
    });
  } catch (err) {
    try { ssh.dispose(); } catch {}
    return res.status(503).json({
      success: false,
      message: `Connexion SSH échouée : ${err.message}`,
      elapsed: Date.now() - start,
    });
  }
};

// ══════════════════════════════════════════════════════════════
//  GET /ssh/sessions
// ══════════════════════════════════════════════════════════════
const getSSHSessions = async (_req, res) => {
  const active = [];
  for (const [auditId, s] of sessions.entries()) {
    active.push({
      auditId, host: s.host, connected: s.ssh.isConnected(),
      sessionId: s.sessionId,
      connectedAt: new Date(s.connectedAt).toISOString(),
      ageMinutes: Math.round((Date.now() - s.connectedAt) / 60000),
    });
  }
  return res.status(200).json({ sessions: active, total: active.length });
};

// ── Fermer proprement à la clôture de l'audit ─────────────────
const closeSSHSession = async (auditId) => {
  const s = sessions.get(parseInt(auditId));
  if (!s) return;
  try {
    if (s.sessionId) {
      await sequelize.query(
        `UPDATE ssh_sessions SET disconnected_at=NOW(), status='DISCONNECTED' WHERE id=:id`,
        { replacements: { id: s.sessionId }, type: QueryTypes.UPDATE }
      ).catch(() => {});
    }
    s.ssh.dispose();
  } catch {}
  sessions.delete(parseInt(auditId));
  console.log(`[SSH] Session fermée — audit ${auditId}`);
};

module.exports = { runSSHCritere, runSSHAll, testSSH, getSSHSessions, closeSSHSession };


