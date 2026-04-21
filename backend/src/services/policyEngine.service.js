const { executeSSHCommand } = require('./ssh.service');
const Groq = require('groq-sdk');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ══════════════════════════════════════════════════════════════
//  ANALYSE IA — Groq LLaMA
// ══════════════════════════════════════════════════════════════
async function analyzeWithAI(politique, status, actualValue, rawData) {
  try {
    const prompt = `Tu es un expert en infrastructure Linux et cybersécurité industrielle.

Analyse ce résultat de monitoring système :
- Politique surveillée : ${politique.name}
- Type de vérification : ${politique.policy_type}
- Valeur mesurée : ${actualValue}
- Seuil configuré : ${politique.threshold_value}${politique.policy_type !== 'service' && politique.policy_type !== 'uptime' ? '%' : ''}
- Statut détecté : ${status}
- Données brutes SSH :
${rawData}

Réponds UNIQUEMENT en JSON valide sans markdown :
{
  "diagnostic": "explication claire du problème en 1-2 phrases maximum",
  "cause_probable": "cause la plus probable en une phrase",
  "urgence": "IMMÉDIATE",
  "recommandations": [
    "action concrète 1 avec commande Linux si applicable",
    "action concrète 2",
    "action concrète 3"
  ],
  "impact": "impact potentiel si non traité en une phrase"
}`;

    const completion = await groq.chat.completions.create({
      model:      'llama-3.3-70b-versatile',
      messages:   [{ role: 'user', content: prompt }],
      max_tokens: 600,
      temperature: 0.3,
    });

    const text  = completion.choices[0].message.content || '';
    const clean = text.replace(/```json|```/g, '').trim();
    return JSON.parse(clean);
  } catch (e) {
    console.warn('[IA] Analyse échouée:', e.message);
    return null;
  }
}

// ══════════════════════════════════════════════════════════════
//  CHECKS SSH
// ══════════════════════════════════════════════════════════════

async function checkCPU() {
  const cpuOut  = await executeSSHCommand("top -bn1 | grep 'Cpu(s)'");
  const procOut = await executeSSHCommand("ps aux --sort=-%cpu | head -5 | awk '{print $11, $3\"%\"}'").catch(() => '');

  const idleMatch = cpuOut.match(/(\d+\.?\d*)\s*id/);
  const idle      = idleMatch ? parseFloat(idleMatch[1]) : 0;
  const value     = Math.round(100 - idle);

  const rawData = `CPU output: ${cpuOut}\nTop processus:\n${procOut}`;
  return { value: `${value}%`, raw: value, rawData };
}

async function checkRAM() {
  const out   = await executeSSHCommand("free -m | grep Mem");
  const parts = out.trim().split(/\s+/);
  const total = parseInt(parts[1]);
  const used  = parseInt(parts[2]);
  const free  = parseInt(parts[3]);
  const pct   = Math.round((used / total) * 100);

  const rawData = `RAM: ${used}MB utilisés / ${total}MB total (${pct}%) — libre: ${free}MB`;
  return { value: `${pct}%`, raw: pct, rawData };
}

async function checkDisk() {
  const out   = await executeSSHCommand("df -h / | tail -1");
  const parts = out.trim().split(/\s+/);
  const pct   = parseInt(parts[4]);
  const used  = parts[2];
  const total = parts[1];
  const avail = parts[3];

  const rawData = `Disque /: ${used} utilisés sur ${total} (${pct}%) — disponible: ${avail}`;
  return { value: `${pct}%`, raw: pct, rawData };
}

async function checkService(serviceName) {
  try {
    const statusOut = await executeSSHCommand(`systemctl is-active ${serviceName}`);
    const active    = statusOut.trim() === 'active';

    const detailOut = await executeSSHCommand(`systemctl status ${serviceName} | head -8`).catch(() => '');
    const rawData   = `Service ${serviceName}: ${statusOut.trim()}\n${detailOut}`;

    return { value: statusOut.trim(), raw: active ? 0 : 100, rawData };
  } catch (err) {
    return { value: 'error', raw: 100, rawData: `Erreur SSH: ${err.message}` };
  }
}

async function checkUptime() {
  const uptimeOut  = await executeSSHCommand("uptime -p");
  const loadOut    = await executeSSHCommand("uptime | awk -F'load average:' '{print $2}'").catch(() => '');
  const rawData    = `Uptime: ${uptimeOut.trim()} | Load: ${loadOut.trim()}`;
  return { value: uptimeOut.trim(), raw: 0, rawData };
}

// ══════════════════════════════════════════════════════════════
//  RUN POLICY — avec analyse IA si FAIL
// ══════════════════════════════════════════════════════════════
async function runPolicy(politique) {
  try {
    let result;
    const type = politique.policy_type;

    if      (type === 'cpu')     result = await checkCPU();
    else if (type === 'ram')     result = await checkRAM();
    else if (type === 'disk')    result = await checkDisk();
    else if (type === 'service') result = await checkService(politique.command);
    else if (type === 'uptime')  result = await checkUptime();
    else result = { value: 'unknown', raw: 0, rawData: 'Type inconnu' };

    const threshold = politique.threshold_value || 80;
    const status    = result.raw > threshold ? 'FAIL' : 'PASS';

    // ── Analyse IA uniquement si FAIL ─────────────────────────
    let aiAnalysis  = null;
    let suggestions = [];
    let outputMsg   = '';

    if (status === 'FAIL') {
      console.log(`[IA] Analyse en cours pour "${politique.name}"...`);
      aiAnalysis = await analyzeWithAI(politique, status, result.value, result.rawData);

      if (aiAnalysis) {
        console.log(`[IA] Diagnostic: ${aiAnalysis.diagnostic}`);
        suggestions = aiAnalysis.recommandations || [];
        outputMsg = [
          `[FAIL] ${politique.name}`,
          `Valeur mesurée : ${result.value} | Seuil : ${threshold}${type !== 'service' && type !== 'uptime' ? '%' : ''}`,
          '',
          `🤖 Diagnostic IA :`,
          aiAnalysis.diagnostic,
          '',
          `⚠️ Cause probable : ${aiAnalysis.cause_probable}`,
          `🚨 Urgence : ${aiAnalysis.urgence}`,
          `💥 Impact : ${aiAnalysis.impact}`,
        ].join('\n');
      } else {
        // Fallback si IA échoue
        outputMsg = `[FAIL] ${politique.name}\nValeur: ${result.value} | Seuil: ${threshold}${type !== 'service' && type !== 'uptime' ? '%' : ''}\n\n${result.rawData}`;
        suggestions = getStaticSuggestions(type, politique.command, result.value, threshold);
      }
    } else {
      outputMsg = [
        `[PASS] ${politique.name}`,
        `Valeur mesurée : ${result.value} | Seuil : ${threshold}${type !== 'service' && type !== 'uptime' ? '%' : ''}`,
        '',
        `✅ ${result.rawData}`,
      ].join('\n');
      suggestions = [`✅ ${politique.name} fonctionne normalement — valeur: ${result.value}`];
    }

    return {
      status,
      actual_value: result.value,
      output:       outputMsg,
      reco:         suggestions,
      aiAnalysis,
    };

  } catch (err) {
    console.error(`[Policy] Erreur sur "${politique.name}":`, err.message);
    return {
      status:       'ERROR',
      actual_value: 'N/A',
      output:       `❌ Erreur lors de l'exécution de "${politique.name}"\n${err.message}\n\nVérifiez la connexion SSH et les credentials.`,
      reco:         ['Vérifier la connexion SSH', 'Vérifier les credentials dans ssh.service.js', 'Relancer le backend'],
      aiAnalysis:   null,
    };
  }
}

// ══════════════════════════════════════════════════════════════
//  SUGGESTIONS STATIQUES (fallback si IA indisponible)
// ══════════════════════════════════════════════════════════════
function getStaticSuggestions(type, command, val, threshold) {
  if (type === 'cpu') return [
    `🔴 CPU à ${val} — seuil ${threshold}% dépassé`,
    'Voir les processus : ps aux --sort=-%cpu | head -10',
    'Tuer un processus : kill -9 <PID>',
    'Vérifier les tâches cron : crontab -l',
    'Redémarrer si persistant : sudo reboot',
  ];
  if (type === 'ram') return [
    `🔴 RAM à ${val} — seuil ${threshold}% dépassé`,
    'Voir la consommation : ps aux --sort=-%mem | head -10',
    'Libérer le cache : sudo sync',
    'Redémarrer les services gourmands',
  ];
  if (type === 'disk') return [
    `🔴 Disque à ${val} — seuil ${threshold}% dépassé`,
    'Gros fichiers : du -sh /* 2>/dev/null | sort -rh | head -10',
    'Nettoyer logs : sudo journalctl --vacuum-size=100M',
    'Paquets inutiles : sudo apt autoremove && sudo apt clean',
  ];
  if (type === 'service') return [
    `🔴 Service "${command}" est inactif`,
    `Démarrer : sudo systemctl start ${command}`,
    `Activer : sudo systemctl enable ${command}`,
    `Logs : sudo journalctl -u ${command} -n 50`,
  ];
  return [`⚠️ Problème détecté — valeur: ${val}`, 'Consulter les logs système'];
}

module.exports = { runPolicy };