// src/controllers/ssh_execution.controller.js
// Exécution SSH réelle sur les équipements via ssh2
const { Client } = require('ssh2');
const fs         = require('fs');
const path       = require('path');
const sequelize  = require('../config/database');
const { QueryTypes } = require('sequelize');

// ── Timeout SSH (ms) ──────────────────────────────────────────
const SSH_TIMEOUT = 15000;

// ── Exécuter une commande SSH sur un host donné ───────────────
function execSSH({ host, port = 22, username, password, privateKey, command, timeout = SSH_TIMEOUT }) {
  return new Promise((resolve, reject) => {
    const conn    = new Client();
    let output    = '';
    let errOutput = '';
    let timer;

    conn.on('ready', () => {
      timer = setTimeout(() => {
        conn.end();
        reject(new Error(`Timeout SSH (${timeout / 1000}s)`));
      }, timeout);

      conn.exec(command, (err, stream) => {
        if (err) { clearTimeout(timer); conn.end(); return reject(err); }

        stream.on('data',         d => { output     += d.toString(); });
        stream.stderr.on('data',  d => { errOutput  += d.toString(); });
        stream.on('close', (code) => {
          clearTimeout(timer);
          conn.end();
          resolve({ output: output.trim(), stderr: errOutput.trim(), exitCode: code });
        });
      });
    });

    conn.on('error', err => {
      clearTimeout(timer);
      reject(err);
    });

    // Construction config connexion
    const connConfig = {
      host,
      port: parseInt(port) || 22,
      username,
      readyTimeout: timeout,
    };

    if (privateKey) {
      try {
        connConfig.privateKey = fs.readFileSync(privateKey);
      } catch {
        connConfig.privateKey = privateKey; // déjà une chaîne PEM
      }
    } else if (password) {
      connConfig.password = password;
    } else {
      // Tenter clé SSH par défaut (~/.ssh/id_rsa)
      const defaultKey = path.join(process.env.HOME || '/root', '.ssh', 'id_rsa');
      if (fs.existsSync(defaultKey)) {
        connConfig.privateKey = fs.readFileSync(defaultKey);
      }
    }

    conn.connect(connConfig);
  });
}

// ── Vérifier si la sortie correspond au résultat attendu ──────
function checkExpected(output, expected) {
  if (!expected || !expected.trim()) return null; // pas de vérification auto
  const clean = expected.trim().toLowerCase();
  const out   = output.trim().toLowerCase();
  // Regex ou simple inclusion
  try {
    const re = new RegExp(clean);
    return re.test(out);
  } catch {
    return out.includes(clean);
  }
}

// ══════════════════════════════════════════════════════════════
//  POST /planification/audit/:auditId/critere/:critereId/ssh-run
//  Exécuter la commande SSH d'un critère et sauvegarder le résultat
// ══════════════════════════════════════════════════════════════
const runSSHCritere = async (req, res) => {
  const { auditId, critereId } = req.params;
  // Optionnel: override SSH params depuis le body
  const { ssh_host, ssh_user, ssh_password, ssh_key, ssh_port } = req.body;

  try {
    // ── 1. Récupérer infos critère + équipement ───────────────
    const [critere] = await sequelize.query(`
      SELECT c.id, c.libelle, c.coefficient, c.mode_verification,
             c.ssh_command, c.ssh_expected,
             e.ssh_host, e.ssh_user, e.ssh_port,
             e.ssh_key_path,
             p.id as planif_id
      FROM criteres c
      JOIN checklists cl  ON cl.id = c.checklist_id
      JOIN planifications p ON p.checklist_id = cl.id
      JOIN audits a         ON a.planification_id = p.id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      WHERE c.id = :critereId AND a.id = :auditId`,
      { replacements: { critereId, auditId }, type: QueryTypes.SELECT }
    );

    if (!critere) return res.status(404).json({ message: 'Critère introuvable.' });
    if (!critere.ssh_command) return res.status(400).json({ message: 'Aucune commande SSH configurée pour ce critère.' });

    // ── 2. Déterminer les paramètres SSH ──────────────────────
    const host       = ssh_host     || critere.ssh_host;
    const username   = ssh_user     || critere.ssh_user;
    const password   = ssh_password || null;
    const privateKey = ssh_key      || critere.ssh_key_path;
    const port       = ssh_port     || critere.ssh_port || 22;

    if (!host)     return res.status(400).json({ message: 'Hôte SSH non configuré pour cet équipement.' });
    if (!username) return res.status(400).json({ message: 'Utilisateur SSH non configuré.' });

    // ── 3. Enregistrer session SSH ────────────────────────────
    const [[session]] = await sequelize.query(`
      INSERT INTO ssh_sessions
        (audit_id, critere_id, host, username, command, status, started_at)
      VALUES (:auditId, :critereId, :host, :username, :command, 'RUNNING', NOW())
      RETURNING id`,
      { replacements: { auditId, critereId, host, username, command: critere.ssh_command },
        type: QueryTypes.INSERT }
    );
    const sessionId = session?.id;

    // ── 4. Exécution SSH ──────────────────────────────────────
    let sshResult;
    let sshError = null;
    const startTime = Date.now();

    try {
      sshResult = await execSSH({
        host, port, username, password, privateKey,
        command: critere.ssh_command,
      });
    } catch (err) {
      sshError = err.message;
    }

    const elapsed = Date.now() - startTime;
    const output  = sshResult?.output || '';
    const exitCode = sshResult?.exitCode ?? -1;

    // ── 5. Vérification auto si ssh_expected défini ───────────
    const matched = !sshError ? checkExpected(output, critere.ssh_expected) : null;
    const autoReponse = matched === true  ? 'CONFORME'
                      : matched === false ? 'NON_CONFORME'
                      : null; // null = pas de vérification auto, l'auditeur décide

    // ── 6. Mettre à jour session SSH ──────────────────────────
    if (sessionId) {
      await sequelize.query(`
        UPDATE ssh_sessions SET
          status      = :status,
          output      = :output,
          exit_code   = :exitCode,
          error_msg   = :errorMsg,
          duration_ms = :duration,
          completed_at= NOW()
        WHERE id = :id`,
        { replacements: {
            status:   sshError ? 'ERROR' : 'SUCCESS',
            output:   sshError ? sshError : output,
            exitCode: exitCode,
            errorMsg: sshError || null,
            duration: elapsed,
            id:       sessionId,
          },
          type: QueryTypes.UPDATE }
      );
    }

    // ── 7. Sauvegarder résultat dans resultats_audit ──────────
    if (!sshError && autoReponse) {
      const coeff  = parseFloat(critere.coefficient) || 1;
      const points = autoReponse === 'CONFORME' ? coeff : 0;

      const [existing] = await sequelize.query(
        `SELECT id FROM resultats_audit WHERE audit_id=:auditId AND critere_id=:critereId`,
        { replacements: { auditId, critereId }, type: QueryTypes.SELECT }
      );

      if (existing) {
        await sequelize.query(`
          UPDATE resultats_audit SET
            reponse='${autoReponse}', commentaire='[SSH Auto]',
            points_obtenus=:points, ssh_output=:output,
            ssh_verified_at=NOW(), mode_saisie='SSH', checked_at=NOW()
          WHERE audit_id=:auditId AND critere_id=:critereId`,
          { replacements: { points, output, auditId, critereId }, type: QueryTypes.UPDATE }
        );
      } else {
        await sequelize.query(`
          INSERT INTO resultats_audit
            (audit_id, critere_id, reponse, commentaire, points_obtenus,
             ssh_output, ssh_verified_at, mode_saisie, checked_at)
          VALUES
            (:auditId, :critereId, '${autoReponse}', '[SSH Auto]', :points,
             :output, NOW(), 'SSH', NOW())`,
          { replacements: { auditId, critereId, points, output }, type: QueryTypes.INSERT }
        );
      }

      // Recalc score audit
      await recalcScore(auditId);
    }

    // ── 8. Réponse ────────────────────────────────────────────
    return res.status(200).json({
      success:     !sshError,
      output:      sshError || output,
      exitCode,
      elapsed,
      sessionId,
      autoReponse,        // CONFORME | NON_CONFORME | null
      matched,            // true | false | null
      sshExpected:        critere.ssh_expected || null,
      error:              sshError || null,
    });

  } catch (err) {
    console.error('[sshExec] runSSHCritere:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
//  POST /planification/audit/:auditId/ssh-run-all
//  Exécuter TOUS les critères SSH de l'audit en parallèle
// ══════════════════════════════════════════════════════════════
const runSSHAll = async (req, res) => {
  const { auditId } = req.params;

  try {
    // Récupérer tous les critères SSH de l'audit
    const criteres = await sequelize.query(`
      SELECT c.id, c.libelle, c.coefficient, c.ssh_command, c.ssh_expected,
             e.ssh_host, e.ssh_user, e.ssh_port, e.ssh_key_path
      FROM criteres c
      JOIN checklists cl   ON cl.id = c.checklist_id
      JOIN planifications p ON p.checklist_id = cl.id
      JOIN audits a         ON a.planification_id = p.id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      WHERE a.id = :auditId
        AND c.mode_verification = 'SSH'
        AND c.ssh_command IS NOT NULL
        AND c.ssh_command != ''`,
      { replacements: { auditId }, type: QueryTypes.SELECT }
    );

    if (criteres.length === 0) {
      return res.status(200).json({ message: 'Aucun critère SSH trouvé.', results: [] });
    }

    // Exécuter en parallèle (max 5 à la fois)
    const BATCH = 5;
    const results = [];

    for (let i = 0; i < criteres.length; i += BATCH) {
      const batch = criteres.slice(i, i + BATCH);
      const batchResults = await Promise.allSettled(
        batch.map(async (c) => {
          const host     = c.ssh_host;
          const username = c.ssh_user;
          if (!host || !username) {
            return { critereId: c.id, libelle: c.libelle, success: false, error: 'SSH non configuré sur l\'équipement' };
          }
          try {
            const startTime = Date.now();
            const sshRes = await execSSH({
              host, port: c.ssh_port || 22,
              username, privateKey: c.ssh_key_path,
              command: c.ssh_command,
            });
            const elapsed    = Date.now() - startTime;
            const output     = sshRes.output;
            const matched    = checkExpected(output, c.ssh_expected);
            const autoReponse = matched === true ? 'CONFORME' : matched === false ? 'NON_CONFORME' : null;

            // Sauvegarder si auto-détecté
            if (autoReponse) {
              const coeff  = parseFloat(c.coefficient) || 1;
              const points = autoReponse === 'CONFORME' ? coeff : 0;
              const [existing] = await sequelize.query(
                `SELECT id FROM resultats_audit WHERE audit_id=:auditId AND critere_id=:critereId`,
                { replacements: { auditId, critereId: c.id }, type: QueryTypes.SELECT }
              );
              if (existing) {
                await sequelize.query(`
                  UPDATE resultats_audit SET reponse=:r, commentaire='[SSH Auto]',
                    points_obtenus=:p, ssh_output=:o, ssh_verified_at=NOW(), mode_saisie='SSH', checked_at=NOW()
                  WHERE audit_id=:auditId AND critere_id=:critereId`,
                  { replacements: { r: autoReponse, p: points, o: output, auditId, critereId: c.id }, type: QueryTypes.UPDATE }
                );
              } else {
                await sequelize.query(`
                  INSERT INTO resultats_audit (audit_id, critere_id, reponse, commentaire, points_obtenus, ssh_output, ssh_verified_at, mode_saisie, checked_at)
                  VALUES (:auditId, :critereId, :r, '[SSH Auto]', :p, :o, NOW(), 'SSH', NOW())`,
                  { replacements: { auditId, critereId: c.id, r: autoReponse, p: points, o: output }, type: QueryTypes.INSERT }
                );
              }
            }
            return { critereId: c.id, libelle: c.libelle, success: true, output, exitCode: sshRes.exitCode, elapsed, matched, autoReponse };
          } catch (err) {
            return { critereId: c.id, libelle: c.libelle, success: false, error: err.message };
          }
        })
      );
      batchResults.forEach(r => results.push(r.status === 'fulfilled' ? r.value : { success: false, error: r.reason?.message }));
    }

    await recalcScore(auditId);

    const ok  = results.filter(r => r.autoReponse === 'CONFORME').length;
    const nok = results.filter(r => r.autoReponse === 'NON_CONFORME').length;
    const err = results.filter(r => !r.success).length;

    return res.status(200).json({
      total: results.length, ok, nok, errors: err,
      results,
    });

  } catch (err) {
    console.error('[sshExec] runSSHAll:', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
//  GET /planification/audit/:auditId/ssh-sessions
//  Historique des sessions SSH de l'audit
// ══════════════════════════════════════════════════════════════
const getSSHSessions = async (req, res) => {
  try {
    const { auditId } = req.params;
    const sessions = await sequelize.query(`
      SELECT s.id, s.critere_id, s.host, s.username, s.command,
             s.status, s.output, s.exit_code, s.error_msg,
             s.duration_ms, s.started_at, s.completed_at,
             c.libelle as critere_libelle
      FROM ssh_sessions s
      JOIN criteres c ON c.id = s.critere_id
      WHERE s.audit_id = :auditId
      ORDER BY s.started_at DESC`,
      { replacements: { auditId }, type: QueryTypes.SELECT }
    );
    return res.status(200).json({ sessions });
  } catch (err) {
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// ── Helper recalc score ───────────────────────────────────────
async function recalcScore(auditId) {
  try {
    const [data] = await sequelize.query(`
      SELECT
        COUNT(*) FILTER (WHERE ra.reponse='CONFORME')     as ok,
        COUNT(*) FILTER (WHERE ra.reponse='NON_CONFORME') as nok,
        COUNT(*) FILTER (WHERE ra.reponse IS NOT NULL)    as total,
        COALESCE(SUM(ra.points_obtenus),0)                as points,
        COALESCE(SUM(c.coefficient),0)                    as max_points
      FROM criteres c
      JOIN audits a        ON a.id = :auditId
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN resultats_audit ra ON ra.critere_id=c.id AND ra.audit_id=:auditId
      WHERE c.checklist_id = p.checklist_id`,
      { replacements: { auditId }, type: QueryTypes.SELECT }
    );
    const score = Math.round((parseFloat(data.points)||0) / (parseFloat(data.max_points)||1) * 100);
    await sequelize.query(
      `UPDATE audits SET score=:score, checks_ok=:ok, checks_nok=:nok, total_checks=:total WHERE id=:auditId`,
      { replacements: { score, ok: parseInt(data.ok)||0, nok: parseInt(data.nok)||0, total: parseInt(data.total)||0, auditId },
        type: QueryTypes.UPDATE }
    );
  } catch (_) {}
}

module.exports = { runSSHCritere, runSSHAll, getSSHSessions };