const { Politique, PolitiqueResult } = require('../models/politique.model');
const { runPolicy } = require('../services/policyEngine.service');
const { executeSSHCommand } = require('../services/ssh.service');

// ── Mapping nom DB → ID frontend ──────────────────────────────
const NAME_TO_ID = {
  'Sécurité SSH':           'ssh',
  'État des serveurs':      'health',
  'Disponibilité services': 'uptime',
  'Audit des logs':         'logs',
  'Espace disque':          'backup',
  'Mémoire RAM':            'updates',
  'Conformité réseau':      'network',
  'Intégrité fichiers':     'files',
  'Performance applicative':'health',
};

// ── Mapping ID frontend → nom DB ──────────────────────────────
const ID_TO_NAME = {
  'ssh':     'Sécurité SSH',
  'health':  'État des serveurs',
  'uptime':  'Disponibilité services',
  'logs':    'Audit des logs',
  'backup':  'Espace disque',
  'updates': 'Mémoire RAM',
  'network': 'Conformité réseau',
  'files':   'Intégrité fichiers',
  'users':   'Audit des logs',
};

// ── Politiques par défaut ─────────────────────────────────────
const DEFAULT_POLITIQUES = [
  { name: 'Sécurité SSH',           policy_type: 'service', command: 'ssh',            threshold_value: 0,  severity: 'HIGH',     description: 'Bruteforce, root login, clés non autorisées', frequency: '08:00 / jour'  },
  { name: 'État des serveurs',       policy_type: 'cpu',     command: 'cpu',            threshold_value: 85, severity: 'HIGH',     description: 'CPU, RAM, disque, température',               frequency: 'toutes 10 min' },
  { name: 'Disponibilité services',  policy_type: 'service', command: 'cron',           threshold_value: 0,  severity: 'MEDIUM',   description: 'HTTP, DB, API, ping machines',                frequency: 'toutes 5 min'  },
  { name: 'Audit des logs',          policy_type: 'service', command: 'rsyslog',        threshold_value: 0,  severity: 'MEDIUM',   description: 'auth.log, syslog, anomalies',                 frequency: 'toutes 1h'     },
  { name: 'Espace disque',           policy_type: 'disk',    command: 'disk',           threshold_value: 90, severity: 'CRITICAL', description: 'Vérification espace disque critique',         frequency: 'toutes 30 min' },
  { name: 'Mémoire RAM',             policy_type: 'ram',     command: 'ram',            threshold_value: 80, severity: 'HIGH',     description: 'Utilisation mémoire excessive',               frequency: 'toutes 10 min' },
  { name: 'Conformité réseau',       policy_type: 'service', command: 'NetworkManager', threshold_value: 0,  severity: 'HIGH',     description: 'Ports ouverts, firewall, intrusions',         frequency: 'toutes 2h'     },
  { name: 'Intégrité fichiers',      policy_type: 'uptime',  command: 'uptime',         threshold_value: 0,  severity: 'MEDIUM',   description: 'Modifications non autorisées',                frequency: 'toutes 24h'    },
  { name: 'Performance applicative', policy_type: 'cpu',     command: 'cpu',            threshold_value: 70, severity: 'LOW',      description: 'Temps de réponse, latence API',               frequency: 'toutes 15 min' },
];

// ── Suggestions selon type et problème ───────────────────────
function getSuggestions(policyType, command, status, val, threshold) {
  if (status !== 'CRITICAL' && status !== 'WARNING') {
    return [`✅ Fonctionne normalement — valeur: ${val}`];
  }

  if (policyType === 'cpu') {
    return [
      `🔴 CPU à ${val} — seuil ${threshold}% dépassé`,
      'Voir les processus gourmands : ps aux --sort=-%cpu | head -10',
      'Tuer un processus : kill -9 <PID>',
      'Vérifier les tâches cron : crontab -l',
      'Redémarrer si persistant : sudo reboot',
    ];
  }
  if (policyType === 'ram') {
    return [
      `🔴 RAM à ${val} — seuil ${threshold}% dépassé`,
      'Voir la consommation : ps aux --sort=-%mem | head -10',
      'Libérer le cache : sudo sync && sudo sh -c "echo 3 > /proc/sys/vm/drop_caches"',
      'Redémarrer les services gourmands',
      'Envisager d\'augmenter la RAM ou ajouter du swap',
    ];
  }
  if (policyType === 'disk') {
    return [
      `🔴 Disque à ${val} — seuil ${threshold}% dépassé`,
      'Trouver les gros fichiers : du -sh /* 2>/dev/null | sort -rh | head -10',
      'Nettoyer les logs : sudo journalctl --vacuum-size=100M',
      'Supprimer paquets inutiles : sudo apt autoremove && sudo apt clean',
      'Supprimer les fichiers temporaires : sudo rm -rf /tmp/*',
    ];
  }
  if (policyType === 'service') {
    return [
      `🔴 Service "${command}" est inactif ou en erreur`,
      `Démarrer le service : sudo systemctl start ${command}`,
      `Activer au démarrage : sudo systemctl enable ${command}`,
      `Voir les logs d'erreur : sudo journalctl -u ${command} -n 50`,
      `Vérifier la configuration : sudo systemctl status ${command}`,
    ];
  }
  return [
    `⚠️ Problème détecté — valeur: ${val}`,
    'Consulter les logs système : sudo journalctl -n 100',
    'Contacter l\'administrateur système',
  ];
}

// ── Initialiser les politiques par défaut ─────────────────────
exports.initPolitiques = async () => {
  const count = await Politique.count();
  if (count === 0) {
    await Politique.bulkCreate(DEFAULT_POLITIQUES);
    console.log('✅ Politiques par défaut créées');
  }
};

// ── GET /api/politiques ───────────────────────────────────────
exports.getAll = async (req, res) => {
  try {
    const politiques = await Politique.findAll({ order: [['id', 'ASC']] });
    const results    = await PolitiqueResult.findAll({ order: [['checked_at', 'DESC']], limit: 50 });
    const pass       = results.filter(r => r.status === 'PASS').length;
    const total      = results.length;
    const score      = total > 0 ? Math.round((pass / total) * 100) : null;
    const warnings   = results.filter(r => r.status === 'FAIL').length;
    const conformes  = results.filter(r => r.status === 'PASS').length;
    res.json({ politiques, score, critiques: 0, warnings, conformes, total: politiques.length });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ── POST /api/politiques/run/:id ──────────────────────────────
exports.runOne = async (req, res) => {
  try {
    const param = req.params.id;
    let politique;

    if (isNaN(param)) {
      const nomRecherche = ID_TO_NAME[param];
      if (!nomRecherche) return res.status(404).json({ message: `Politique "${param}" non trouvée` });
      politique = await Politique.findOne({ where: { name: nomRecherche } });
    } else {
      politique = await Politique.findByPk(parseInt(param));
    }

    if (!politique) return res.status(404).json({ message: 'Politique non trouvée' });

    const result = await runPolicy(politique);
    await PolitiqueResult.create({
      politique_id: politique.id,
      status:       result.status,
      actual_value: result.actual_value,
      output:       result.output,
    });

    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ── POST /api/politiques/run-all ──────────────────────────────
exports.runAll = async (req, res) => {
  try {
    const politiques = await Politique.findAll({ where: { is_active: true } });
    const results    = [];

    for (const p of politiques) {
      try {
        const result = await runPolicy(p);
        await PolitiqueResult.create({
          politique_id: p.id,
          status:       result.status,
          actual_value: result.actual_value,
          output:       result.output,
        });
        results.push({ id: p.id, name: p.name, ...result });
      } catch (e) {
        results.push({ id: p.id, name: p.name, status: 'ERROR', actual_value: 'N/A', output: e.message, reco: [] });
      }
    }

    const fail = results.filter(r => r.status === 'FAIL').length;
    const pass = results.filter(r => r.status === 'PASS').length;
    res.json({ success: true, total: results.length, fail, pass, results });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ── GET /api/politiques/results ───────────────────────────────
exports.getResults = async (req, res) => {
  try {
    const politiques = await Politique.findAll({ where: { is_active: true } });
    const dbResults  = await PolitiqueResult.findAll({
      include: [{ model: Politique }],
      order:   [['checked_at', 'DESC']],
      limit:   200,
    });

    // Dernier résultat par politique_id
    const latestByPolitique = {};
    dbResults.forEach(r => {
      if (!latestByPolitique[r.politique_id]) {
        latestByPolitique[r.politique_id] = r;
      }
    });

    const usedFrontendIds = new Set();
    const results = [];

    politiques.forEach(p => {
      const lastResult = latestByPolitique[p.id];
      let frontendId   = NAME_TO_ID[p.name] || `policy_${p.id}`;

      // Éviter les doublons de frontendId
      if (usedFrontendIds.has(frontendId)) {
        frontendId = `${frontendId}_${p.id}`;
      }
      usedFrontendIds.add(frontendId);

      // Status
      let status = 'PENDING';
      if (lastResult) {
        if      (lastResult.status === 'PASS')  status = 'OK';
        else if (lastResult.status === 'FAIL')  status = 'CRITICAL';
        else if (lastResult.status === 'ERROR') status = 'WARNING';
      }

      // Score historique
      const allForThis = dbResults.filter(r => r.politique_id === p.id);
      const passCount  = allForThis.filter(r => r.status === 'PASS').length;
      const score      = allForThis.length > 0 ? Math.round((passCount / allForThis.length) * 100) : null;

      // Suggestions précises
      const suggestions = getSuggestions(
        p.policy_type,
        p.command,
        status,
        lastResult?.actual_value || 'N/A',
        p.threshold_value,
      );

      results.push({
        id:          frontendId,
        status,
        score,
        lastRun:     lastResult?.checked_at || null,
        details:     lastResult?.output || '⏳ Aucun résultat — cliquez sur ▶ pour lancer la vérification.',
        alerts:      lastResult?.status === 'FAIL' ? 1 : 0,
        machineIp:   '127.0.0.1',
        suggestions,
      });
    });

    // Score global
    const allLatest   = Object.values(latestByPolitique);
    const passTotal   = allLatest.filter(r => r.status === 'PASS').length;
    const globalScore = allLatest.length > 0
      ? Math.round((passTotal / allLatest.length) * 100)
      : null;

    res.json({ results, machines: ['127.0.0.1'], globalScore });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ── POST /api/politiques/test-ssh ─────────────────────────────
exports.testSSH = async (req, res) => {
  try {
    const out = await executeSSHCommand('uptime');
    res.json({ success: true, output: out });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
// ── GET /api/politiques/history ───────────────────────────────
exports.getHistory = async (req, res) => {
  try {
    const [rows] = await require('../config/database').query(`
      SELECT 
        pr.politique_id,
        p.name,
        p.policy_type,
        pr.actual_value,
        pr.status,
        DATE_TRUNC('hour', pr.checked_at) AS hour
      FROM politique_results pr
      JOIN politiques p ON p.id = pr.politique_id
      WHERE pr.checked_at >= NOW() - INTERVAL '24 hours'
        AND pr.status != 'ERROR'
        AND pr.actual_value != 'N/A'
        AND p.policy_type IN ('cpu', 'ram', 'disk')
      ORDER BY hour ASC
    `);

    // Grouper par heure et par type
    const history = {};
    rows.forEach(r => {
      const h = new Date(r.hour).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      if (!history[h]) history[h] = { time: h };
      const val = parseInt(r.actual_value);
      if (!isNaN(val)) {
        if (r.policy_type === 'cpu')  history[h].cpu  = val;
        if (r.policy_type === 'ram')  history[h].ram  = val;
        if (r.policy_type === 'disk') history[h].disk = val;
      }
    });

    res.json({ history: Object.values(history) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};