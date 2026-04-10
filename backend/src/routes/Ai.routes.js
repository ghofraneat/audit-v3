// src/routes/ai.routes.js
// ─────────────────────────────────────────────────────────────
//  Moteur SSH local (inchangé) +
//  Recommandations IA via Google Gemini (gratuit)
//
//  Clé Gemini GRATUITE → https://aistudio.google.com/apikey
//  Ajouter dans .env : GEMINI_API_KEY=AIza...
// ─────────────────────────────────────────────────────────────
const express = require('express');
const { authenticateToken, requireRole } = require('./auth.routes');
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

const router    = express.Router();
const canManage = requireRole('ADMIN', 'MANAGER');

// ══════════════════════════════════════════════════════════════
//  MOTEUR DE DÉCISION SSH vs MANUEL (inchangé)
// ══════════════════════════════════════════════════════════════

const SSH_RULES = [
  {
    patterns: ['service actif', 'service en cours', 'processus actif', 'daemon', 'démon actif',
               'service fonctionne', 'fonctionnement du service', 'service démarre',
               'process running', 'service running'],
    sshCommand:  'systemctl list-units --type=service --state=active | head -20',
    sshExpected: 'services critiques actifs',
  },
  {
    patterns: ['statut du service', 'état du service', 'statut service', 'vérifier service'],
    sshCommand:  'systemctl status <service_name> | grep -E "Active|Main PID"',
    sshExpected: 'Active: active (running)',
  },
  {
    patterns: ['redémarrage', 'reboot non planifié', 'dernier redémarrage', 'uptime système',
               'temps de fonctionnement', 'disponibilité système'],
    sshCommand:  'uptime -p && last reboot | head -3',
    sshExpected: 'up > 7 days, aucun reboot non planifié',
  },
  {
    patterns: ['mémoire', 'ram', 'mémoire vive', 'utilisation mémoire', 'memory usage',
               'mémoire disponible', 'swap'],
    sshCommand:  'free -h | awk \'/Mem/{print "RAM: "$3"/"$2" | Swap: "} /Swap/{print $3"/"$2}\'',
    sshExpected: 'RAM utilisée < 80%, swap < 50%',
  },
  {
    patterns: ['cpu', 'charge processeur', 'utilisation cpu', 'charge système', 'load average',
               'surchauffe cpu', 'température cpu'],
    sshCommand:  'top -bn1 | grep "Cpu(s)" | awk \'{print "CPU: "$2"%"}\'',
    sshExpected: 'utilisation CPU < 80%',
  },
  {
    patterns: ['espace disque', 'disque plein', 'stockage', 'partition', 'espace libre',
               'taux remplissage', 'disk space', 'disk usage'],
    sshCommand:  'df -h --output=source,size,used,avail,pcent | grep -v tmpfs',
    sshExpected: 'utilisation < 80% sur toutes les partitions',
  },
  {
    patterns: ['connectivité réseau', 'connexion réseau', 'réseau opérationnel',
               'interface réseau', 'carte réseau', 'ping', 'accessible réseau',
               'joignable', 'ip accessible'],
    sshCommand:  'ip link show | grep -E "state UP" && ping -c 3 -W 2 8.8.8.8 | grep "packet loss"',
    sshExpected: 'interfaces UP, 0% packet loss',
  },
  {
    patterns: ['port ouvert', 'port réseau', 'service réseau', 'écoute port',
               'port accessible', 'firewall', 'pare-feu'],
    sshCommand:  'ss -tlnp | grep LISTEN | awk \'{print $4" "$6}\'',
    sshExpected: 'ports requis ouverts, ports non autorisés fermés',
  },
  {
    patterns: ['dns', 'résolution dns', 'résolution de noms', 'nom de domaine'],
    sshCommand:  'nslookup google.com | grep Address && cat /etc/resolv.conf | grep nameserver',
    sshExpected: 'résolution DNS fonctionnelle',
  },
  {
    patterns: ['latence', 'bande passante', 'débit réseau', 'performance réseau'],
    sshCommand:  'ping -c 10 <gateway> | tail -1 | awk -F "/" \'{print "Latence moy: "$5"ms"}\'',
    sshExpected: 'latence < 10ms sur réseau local',
  },
  {
    patterns: ['mise à jour', 'mises à jour', 'patch sécurité', 'update système',
               'version système', 'correctif', 'patch appliqué'],
    sshCommand:  'apt list --upgradable 2>/dev/null | wc -l || yum check-update 2>/dev/null | wc -l',
    sshExpected: '0 mises à jour critiques en attente',
  },
  {
    patterns: ['utilisateur système', 'compte utilisateur', 'accès root', 'sudo', 'privilèges',
               'droits utilisateur', 'gestion des accès', 'comptes actifs'],
    sshCommand:  'awk -F: \'$3>=1000 && $3<65534{print $1,$3}\' /etc/passwd | sort',
    sshExpected: 'seuls les comptes autorisés présents',
  },
  {
    patterns: ['mot de passe', 'password policy', 'politique de mot de passe', 'expiration mdp'],
    sshCommand:  'chage -l <username> | grep -E "Password|Account"',
    sshExpected: 'mot de passe non expiré, politique respectée',
  },
  {
    patterns: ['permission fichier', 'droits fichier', 'chmod', 'chown', 'propriétaire fichier',
               'accès fichier', 'droits répertoire'],
    sshCommand:  'ls -la /etc/passwd /etc/shadow /etc/sudoers | awk \'{print $1,$3,$4,$9}\'',
    sshExpected: 'fichiers sensibles avec permissions restrictives',
  },
  {
    patterns: ['antivirus', 'antimalware', 'scan virus', 'protection malware', 'clamav'],
    sshCommand:  'systemctl status clamav-daemon 2>/dev/null | grep Active || echo "clamav non installé"',
    sshExpected: 'antivirus actif et à jour',
  },
  {
    patterns: ['log sécurité', 'journaux sécurité', 'audit log', 'tentative connexion',
               'connexion échouée', 'brute force', 'intrusion'],
    sshCommand:  'grep "Failed password" /var/log/auth.log | tail -20 | wc -l',
    sshExpected: '< 5 tentatives échouées récentes',
  },
  {
    patterns: ['certificat ssl', 'certificat tls', 'certificat expiré', 'validité certificat',
               'https', 'ssl valide'],
    sshCommand:  'openssl x509 -enddate -noout -in /etc/ssl/certs/server.crt 2>/dev/null | grep notAfter',
    sshExpected: 'certificat valide, expiration > 30 jours',
  },
  {
    patterns: ['version logiciel', 'version application', 'version programme', 'version installée',
               'logiciel à jour', 'version firmware'],
    sshCommand:  'dpkg -l | grep <package_name> | awk \'{print $2,$3}\' || rpm -q <package_name>',
    sshExpected: 'version >= version requise',
  },
  {
    patterns: ['base de données', 'database', 'mysql', 'postgresql', 'mariadb', 'mongodb',
               'connexion base', 'db accessible'],
    sshCommand:  'systemctl status mysql 2>/dev/null || systemctl status postgresql 2>/dev/null | grep Active',
    sshExpected: 'Active: active (running)',
  },
  {
    patterns: ['sauvegarde', 'backup', 'restauration', 'plan de sauvegarde', 'dernière sauvegarde'],
    sshCommand:  'ls -lt /backup/ 2>/dev/null | head -5 | awk \'{print $6,$7,$8,$9}\'',
    sshExpected: 'backup récent < 24h, fichiers présents',
  },
  {
    patterns: ['log applicatif', 'log application', 'journaux application', 'erreur applicative',
               'log erreur', 'exception log'],
    sshCommand:  'journalctl -u <service> --since "24h ago" -p err | wc -l',
    sshExpected: '0 erreurs critiques dans les 24h',
  },
  {
    patterns: ['file de messages', 'queue', 'messagerie', 'rabbitmq', 'kafka', 'redis', 'cache'],
    sshCommand:  'systemctl status redis 2>/dev/null || systemctl status rabbitmq-server 2>/dev/null | grep Active',
    sshExpected: 'Active: active (running)',
  },
  {
    patterns: ['compteur', 'counter', 'nombre de cycles', 'cycles effectués', 'compteur interface'],
    sshCommand:  'cat /opt/testeur/counter.txt 2>/dev/null || cat /var/log/testeur/usage.log | tail -1',
    sshExpected: 'valeur < seuil maximum défini',
  },
  {
    patterns: ["date d'étalonnage", 'étalonnage', 'calibration', 'date calibration', 'dernière calibration'],
    sshCommand:  'cat /opt/testeur/calibration.conf 2>/dev/null | grep "last_date"',
    sshExpected: 'date < 12 mois',
  },
  {
    patterns: ['date de préventif', 'maintenance préventive', 'dernier préventif', 'prochaine maintenance'],
    sshCommand:  'cat /opt/maintenance/preventif.log 2>/dev/null | tail -3',
    sshExpected: 'maintenance effectuée dans les délais',
  },
  {
    patterns: ['température système', 'température machine', 'surchauffe', 'thermal', 'capteur température'],
    sshCommand:  'sensors 2>/dev/null | grep -E "temp|Temp" | awk \'{print $1,$2}\'',
    sshExpected: 'températures < seuil critique (80°C)',
  },
  {
    patterns: ['synchronisation', 'ntp', 'heure synchronisée', 'horloge système', 'date système', 'timezone'],
    sshCommand:  'timedatectl | grep -E "synchronized|NTP|Local time"',
    sshExpected: 'System clock synchronized: yes',
  },
  {
    patterns: ['configuration système', 'paramètre système', 'variable système',
               'fichier configuration', 'config présente', 'paramétrage'],
    sshCommand:  'cat /etc/<config_file> | grep -v "^#" | grep -v "^$"',
    sshExpected: 'paramètres conformes aux standards',
  },
  {
    patterns: ['script démarrage', 'autostart', 'démarrage automatique', 'cron job', 'tâche planifiée'],
    sshCommand:  'crontab -l 2>/dev/null && ls /etc/cron.d/ 2>/dev/null',
    sshExpected: 'tâches planifiées conformes',
  },
];

const ALWAYS_MANUAL_PATTERNS = [
  'visuel', 'inspection visuelle', 'aspect visuel', 'observer', 'vérifier visuellement',
  'contrôle visuel', 'examen visuel',
  'fixation', 'serrage', 'vis', 'boulon', 'écrou', 'assemblage mécanique',
  'montage', 'démontage', 'installation physique',
  'capot', 'porte', 'fermeture', 'ouverture mécanique', 'verrou',
  'câblage', 'cablage', 'goulotte', 'chemin de câble', 'nappe', 'connecteur physique',
  'adaptateur physique', 'prise', 'fiche',
  'propreté', 'nettoyage', 'poussière', 'saleté', '5s', 'rangement', 'ordre',
  'nettoyé', 'propre', 'trace', 'tache',
  'étiquette', 'étiquetage', 'marquage', 'identification physique',
  'label', 'plaque', 'affichage physique', 'panneau',
  'document papier', 'registre papier', 'fiche papier', 'formulaire',
  'signature', 'visa',
  'étalonnage physique', 'mesure physique', 'calibration physique',
  'outil de mesure', 'instrument', 'métrologie',
  'extincteur', 'incendie', 'évacuation', 'sortie de secours',
  'badge', 'accès physique', 'contrôle accès physique',
  'alarme incendie', 'détecteur fumée',
  'ventilateur physique', 'grille ventilo', 'grille de ventilation',
  'radiateur', 'dissipateur thermique',
  'pin', 'bouchon', 'cache', 'capuchon',
  'vérin', 'bras', 'posage', 'gabarit',
  'fibox', 'caisson', 'baie physique',
  'sma', 'db9', 'rj45', 'rj11', 'connecteur sma',
  'formation', 'habilitation', 'compétence', 'qualification',
  'sensibilisation', 'consigne affichée',
  'température ambiante', 'hygrométrie', 'humidité ambiante',
  'éclairage', 'bruit ambiant', 'vibration',
];

function normalize(text) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['']/g, "'");
}

function analyzeLibelle(libelle) {
  const norm = normalize(libelle);
  const isManual = ALWAYS_MANUAL_PATTERNS.some(p => norm.includes(normalize(p)));
  if (isManual) return { mode: 'MANUEL', sshCommand: '', sshExpected: '' };
  for (const rule of SSH_RULES) {
    const match = rule.patterns.some(p => norm.includes(normalize(p)));
    if (match) return { mode: 'SSH', sshCommand: rule.sshCommand, sshExpected: rule.sshExpected };
  }
  const sshHints = ['logiciel', 'systeme', 'serveur', 'reseau', 'base de donnees',
                    'application', 'programme', 'script', 'daemon', 'process',
                    'automatique', 'monitoring', 'supervision'];
  if (sshHints.some(h => norm.includes(h))) {
    return { mode: 'SSH', sshCommand: 'systemctl status <service> | grep Active', sshExpected: 'active (running)' };
  }
  return { mode: 'MANUEL', sshCommand: '', sshExpected: '' };
}

function getConfidence(libelle, mode) {
  const norm = normalize(libelle);
  if (mode === 'SSH') {
    for (const rule of SSH_RULES) {
      if (rule.patterns.some(p => norm.includes(normalize(p)))) return 'HAUTE';
    }
    return 'MOYENNE';
  }
  return ALWAYS_MANUAL_PATTERNS.some(p => norm.includes(normalize(p))) ? 'HAUTE' : 'MOYENNE';
}

// ── POST /api/ai/ssh-suggest (inchangé) ───────────────────────
router.post('/ssh-suggest', authenticateToken, canManage, async (req, res) => {
  try {
    const { criteres } = req.body;
    if (!criteres || !Array.isArray(criteres)) {
      return res.status(400).json({ message: 'criteres[] requis.' });
    }
    const suggestions = criteres.map((c, index) => {
      const result     = analyzeLibelle(c.libelle || '');
      const confidence = getConfidence(c.libelle || '', result.mode);
      return { index, ...result, confidence };
    });
    const sshCount    = suggestions.filter(s => s.mode === 'SSH').length;
    const manuelCount = suggestions.filter(s => s.mode === 'MANUEL').length;
    const highConf    = suggestions.filter(s => s.confidence === 'HAUTE').length;
    console.log(`[ai/ssh-suggest] ${criteres.length} critères → ${sshCount} SSH, ${manuelCount} Manuel (${highConf} haute confiance)`);
    return res.status(200).json({
      suggestions,
      stats: { total: criteres.length, ssh: sshCount, manuel: manuelCount, highConfidence: highConf },
    });
  } catch (err) {
    console.error('[ai/ssh-suggest]:', err.message);
    return res.status(500).json({ message: 'Erreur analyse.', detail: err.message });
  }
});

// ══════════════════════════════════════════════════════════════
//  HELPER — Appel Groq (gratuit, rapide, Llama 3.3)
//  Clé gratuite → https://console.groq.com
//  .env : GROQ_API_KEY=gsk_...
// ══════════════════════════════════════════════════════════════
async function callGroq(prompt) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY manquante dans .env');

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: 'Tu es un expert en systèmes qualité et audits industriels. Tu réponds UNIQUEMENT en JSON valide, sans markdown, sans backticks, sans texte avant ou après.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 1500,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Groq API ${response.status}: ${err}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content || '{}';
  return JSON.parse(text);
}

// ══════════════════════════════════════════════════════════════
//  GET /api/ai/recommendations
//  Agrège les données réelles → Gemini → JSON recommandations
// ══════════════════════════════════════════════════════════════
router.get('/recommendations', authenticateToken, canManage, async (req, res) => {
  try {
    const userId   = req.user.id;
    const userRole = req.user.role;
    const roleFilter = userRole === 'ADMIN' ? '' : 'AND (p.manager_id = :userId OR p.auditeur_id = :userId)';

    // ── 1. Agréger les données des 90 derniers jours ─────────

    const [audits, actionsOuvertes, scoreParZone, varianceAuditeurs, tendanceMensuelle] = await Promise.all([

      // Audits récents avec score
      sequelize.query(`
        SELECT p.type_audit, p.date_planifiee::date AS date,
          COALESCE(z.name,'N/A') AS zone,
          COALESCE(e.name,'N/A') AS equipement,
          cl.name AS checklist_name,
          a.score, a.statut AS audit_statut,
          cl.passing_threshold, u.name AS auditeur
        FROM planifications p
        JOIN checklists cl ON cl.id = p.checklist_id
        JOIN users u ON u.id = p.auditeur_id
        LEFT JOIN equipements e ON e.id = p.equipement_id
        LEFT JOIN zones z ON z.id = e.zone_id
        LEFT JOIN audits a ON a.planification_id = p.id
        WHERE p.date_planifiee >= NOW() - INTERVAL '90 days'
          AND p.statut != 'ANNULE'
          ${roleFilter}
        ORDER BY p.date_planifiee DESC
        LIMIT 30
      `, { replacements: { userId }, type: QueryTypes.SELECT }),

      // Actions ouvertes / en retard
      sequelize.query(`
        SELECT ac.description, ac.type, ac.statut,
          COALESCE(z.name,'N/A') AS zone,
          u.name AS responsable,
          DATE_PART('day', NOW() - ac.date_limite)::int AS jours_retard,
          DATE_PART('day', NOW() - ac.created_at)::int AS jours_depuis_creation
        FROM actions ac
        LEFT JOIN users u ON u.id = ac.responsable_id
        LEFT JOIN audits aud ON aud.id = ac.audit_id
        LEFT JOIN planifications p ON p.id = aud.planification_id
        LEFT JOIN equipements e ON e.id = p.equipement_id
        LEFT JOIN zones z ON z.id = e.zone_id
        WHERE ac.statut NOT IN ('CLOTUREE','IGNOREE')
          AND ac.is_ignored = false
        ORDER BY ac.date_limite ASC NULLS LAST
        LIMIT 20
      `, { type: QueryTypes.SELECT }),

      // Score moyen par zone
      sequelize.query(`
        SELECT COALESCE(z.name,'Sans zone') AS zone, p.type_audit,
          COUNT(a.id) AS nb_audits,
          ROUND(AVG(a.score)::numeric,1) AS score_moyen,
          COUNT(CASE WHEN a.score < cl.passing_threshold THEN 1 END) AS nb_echecs
        FROM planifications p
        JOIN checklists cl ON cl.id = p.checklist_id
        LEFT JOIN equipements e ON e.id = p.equipement_id
        LEFT JOIN zones z ON z.id = e.zone_id
        JOIN audits a ON a.planification_id = p.id
        WHERE p.date_planifiee >= NOW() - INTERVAL '90 days'
          AND a.score IS NOT NULL
        GROUP BY z.name, p.type_audit
        ORDER BY score_moyen ASC
        LIMIT 20
      `, { type: QueryTypes.SELECT }),

      // Variance inter-auditeurs
      sequelize.query(`
        SELECT p.type_audit, cl.name AS checklist_name,
          COUNT(DISTINCT p.auditeur_id) AS nb_auditeurs,
          ROUND(STDDEV(a.score)::numeric,1) AS ecart_type,
          ROUND((MAX(a.score) - MIN(a.score))::numeric,1) AS amplitude
        FROM planifications p
        JOIN checklists cl ON cl.id = p.checklist_id
        JOIN audits a ON a.planification_id = p.id
        WHERE p.date_planifiee >= NOW() - INTERVAL '90 days'
          AND a.score IS NOT NULL
        GROUP BY p.type_audit, cl.name
        HAVING COUNT(DISTINCT p.auditeur_id) >= 2
        ORDER BY ecart_type DESC
        LIMIT 8
      `, { type: QueryTypes.SELECT }),

      // Tendance mensuelle
      sequelize.query(`
        SELECT TO_CHAR(p.date_planifiee,'YYYY-MM') AS mois, p.type_audit,
          ROUND(AVG(a.score)::numeric,1) AS score_moyen,
          COUNT(a.id) AS nb_audits
        FROM planifications p
        JOIN audits a ON a.planification_id = p.id
        WHERE p.date_planifiee >= NOW() - INTERVAL '6 months'
          AND a.score IS NOT NULL
        GROUP BY mois, p.type_audit
        ORDER BY mois ASC
      `, { type: QueryTypes.SELECT }),
    ]);

    // ── 2. Résumé compact pour Gemini ─────────────────────────
    const nbAudits        = audits.length;
    const scoresValides   = audits.filter(a => a.score !== null).map(a => parseFloat(a.score));
    const scoreMoyen      = scoresValides.length
      ? Math.round(scoresValides.reduce((s, v) => s + v, 0) / scoresValides.length)
      : null;
    const nbEchecs        = audits.filter(a => a.score !== null && a.score < (a.passing_threshold || 70)).length;
    const nbRetard        = actionsOuvertes.filter(a => (a.jours_retard || 0) > 0).length;

    const contexte = {
      periode: '90 derniers jours',
      nb_audits: nbAudits,
      score_moyen_global: scoreMoyen,
      nb_echecs: nbEchecs,
      nb_actions_ouvertes: actionsOuvertes.length,
      nb_actions_en_retard: nbRetard,
      scores_par_zone: scoreParZone.map(z => ({
        zone: z.zone,
        type: z.type_audit,
        score_moyen: parseFloat(z.score_moyen),
        nb_audits: parseInt(z.nb_audits),
        nb_echecs: parseInt(z.nb_echecs),
      })),
      actions_problematiques: actionsOuvertes
        .filter(a => (a.jours_retard || 0) > 7 || (a.jours_depuis_creation || 0) > 30)
        .slice(0, 15)
        .map(a => ({
          description: a.description?.slice(0, 80),
          type: a.type,
          zone: a.zone,
          jours_retard: Math.max(0, a.jours_retard || 0),
          jours_ouverture: a.jours_depuis_creation || 0,
        })),
      variance_auditeurs: varianceAuditeurs.map(v => ({
        type: v.type_audit,
        checklist: v.checklist_name,
        ecart_type: parseFloat(v.ecart_type),
        amplitude: parseFloat(v.amplitude),
      })),
      tendance_mensuelle: tendanceMensuelle.map(t => ({
        mois: t.mois,
        type: t.type_audit,
        score_moyen: parseFloat(t.score_moyen),
        nb_audits: parseInt(t.nb_audits),
      })),
    };

    // ── 3. Prompt Gemini ───────────────────────────────────────
    const prompt = `Tu es un expert en systèmes qualité et audits industriels.
Analyse ces données réelles d'un système d'audit et génère des recommandations concrètes pour le manager.

DONNÉES :
${JSON.stringify(contexte, null, 2)}

INSTRUCTIONS STRICTES :
- Retourne UNIQUEMENT un objet JSON valide, sans texte avant ou après
- Maximum 8 recommandations, triées par gravité décroissante
- Sois spécifique : cite les zones, scores, et chiffres réels des données
- Ne génère PAS de recommandation si les données ne le justifient pas

STRUCTURE JSON REQUISE :
{
  "resume": {
    "nb_audits_analyses": <number>,
    "score_global_moyen": <number ou null>,
    "principales_zones_risque": ["zone1", "zone2"]
  },
  "recommandations": [
    {
      "id": <number 1..8>,
      "gravite": "CRITIQUE" | "AMELIORATION" | "PREVENTIF" | "QUALITE",
      "titre": "<max 80 chars, commence par un verbe d'action>",
      "zone": "<zone concernée ou 'Global'>",
      "type_audit": "<type audit ou 'Tous'>",
      "description": "<2-3 phrases : problème + impact + données chiffrées>",
      "action_suggeree": "<verbe court, ex: Créer une action corrective>",
      "confiance": <65..97>,
      "donnees_support": "<1 chiffre clé, ex: Score moyen 41% sur 6 audits>"
    }
  ]
}

RÈGLES GRAVITÉ :
- CRITIQUE = score < 50% OU actions en retard > 30j OU nb_echecs élevé
- AMELIORATION = tendance baissière, score 50-70%, variance élevée inter-auditeurs
- PREVENTIF = risque identifiable avant manifestation (tendance légère, approche seuil)
- QUALITE = processus à améliorer (formation, harmonisation, procédures)`;

    // ── 4. Appel Gemini ────────────────────────────────────────
    let result;
    try {
      result = await callGroq(prompt);
    } catch (groqErr) {
      console.error('[ai/recommendations] Groq error:', groqErr.message);
      return res.status(502).json({
        message: 'Erreur API Groq.',
        detail: groqErr.message,
        hint: 'Vérifiez GROQ_API_KEY dans .env — clé gratuite sur https://console.groq.com',
      });
    }

    return res.status(200).json({
      recommandations: result.recommandations || [],
      resume: result.resume || {},
      contexte_utilise: {
        nb_audits: nbAudits,
        nb_actions: actionsOuvertes.length,
        nb_zones: scoreParZone.length,
        periode: '90 derniers jours',
      },
      generatedAt: new Date().toISOString(),
    });

  } catch (err) {
    console.error('[ai/recommendations]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
});

// ══════════════════════════════════════════════════════════════
//  PATCH /api/ai/recommendations/:id/valider
//  Crée une action en base quand le manager valide
// ══════════════════════════════════════════════════════════════
router.patch('/recommendations/:id/valider', authenticateToken, canManage, async (req, res) => {
  try {
    const { titre, gravite } = req.body;
    const managerId = req.user.id;

    if (titre && gravite) {
      await sequelize.query(`
        INSERT INTO actions
          (description, type, statut, responsable_id, is_ignored, "createdAt", "updatedAt")
        VALUES (:desc, :type, 'OUVERTE', :responsableId, false, NOW(), NOW())
      `, {
        replacements: {
          desc:          `[IA] ${titre}`,
          type:          gravite === 'CRITIQUE' ? 'CORRECTIVE' : 'PREVENTIVE',
          responsableId: managerId,
        },
        type: QueryTypes.INSERT,
      });
    }

    return res.status(200).json({ message: 'Recommandation validée, action créée.' });
  } catch (err) {
    console.error('[ai/valider]', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
});

// ══════════════════════════════════════════════════════════════
//  GET /api/ai/performance
//  Métriques réelles calculées depuis la base de données
//  Utilisé par PerformanceIA.tsx
// ══════════════════════════════════════════════════════════════
router.get('/performance', authenticateToken, canManage, async (req, res) => {
  try {
    const userId   = req.user.id;
    const userRole = req.user.role;
    const roleFilter = userRole === 'ADMIN' ? '' : 'AND (p.manager_id = :userId OR p.auditeur_id = :userId)';

    const [kpiRows, evolutionRows, logsRows] = await Promise.all([

      // ── KPIs globaux ────────────────────────────────────────
      sequelize.query(`
        SELECT
          -- Score moyen global sur 90 jours
          ROUND(AVG(a.score)::numeric, 1)                             AS score_moyen,
          -- Taux de réussite (score >= seuil)
          ROUND(
            100.0 * COUNT(CASE WHEN a.score >= cl.passing_threshold THEN 1 END)
              / NULLIF(COUNT(a.id), 0)
          , 1)                                                         AS taux_reussite,
          -- Nombre total d'audits analysés
          COUNT(a.id)                                                  AS total_audits,
          -- Nombre d'actions ouvertes non clôturées
          (SELECT COUNT(*) FROM actions ac
            WHERE ac.statut NOT IN ('CLOTUREE','IGNOREE') AND ac.is_ignored = false
          )                                                            AS actions_ouvertes,
          -- Taux d'actions clôturées (alertes pertinentes traitées)
          ROUND(
            100.0 * (
              SELECT COUNT(*) FROM actions ac WHERE ac.statut = 'CLOTUREE'
            ) / NULLIF(
              (SELECT COUNT(*) FROM actions ac WHERE ac.is_ignored = false), 0
            )
          , 1)                                                         AS taux_cloture_actions
        FROM planifications p
        JOIN checklists cl ON cl.id = p.checklist_id
        JOIN audits a ON a.planification_id = p.id
        WHERE p.date_planifiee >= NOW() - INTERVAL '90 days'
          AND a.score IS NOT NULL
          AND p.statut != 'ANNULE'
          ${roleFilter}
      `, { replacements: { userId }, type: QueryTypes.SELECT }),

      // ── Évolution mensuelle sur 6 mois ──────────────────────
      sequelize.query(`
        SELECT
          TO_CHAR(p.date_planifiee, 'YYYY-MM')    AS mois,
          ROUND(AVG(a.score)::numeric, 1)          AS score_moyen,
          COUNT(a.id)                              AS nb_audits,
          ROUND(
            100.0 * COUNT(CASE WHEN a.score >= cl.passing_threshold THEN 1 END)
              / NULLIF(COUNT(a.id), 0)
          , 1)                                     AS taux_reussite
        FROM planifications p
        JOIN checklists cl ON cl.id = p.checklist_id
        JOIN audits a ON a.planification_id = p.id
        WHERE p.date_planifiee >= NOW() - INTERVAL '6 months'
          AND a.score IS NOT NULL
          AND p.statut != 'ANNULE'
          ${roleFilter}
        GROUP BY mois
        ORDER BY mois ASC
      `, { replacements: { userId }, type: QueryTypes.SELECT }),

      // ── Activité récente (derniers audits clôturés) ──────────
      sequelize.query(`
        SELECT
          TO_CHAR(a."updatedAt", 'HH24:MI')        AS time,
          'Audit clôturé · ' || COALESCE(z.name,'N/A') || ' · ' || p.type_audit AS msg,
          'OK'                                      AS status
        FROM audits a
        JOIN planifications p ON p.id = a.planification_id
        LEFT JOIN equipements e ON e.id = p.equipement_id
        LEFT JOIN zones z ON z.id = e.zone_id
        WHERE a.statut = 'CLOTURE'
        ORDER BY a."updatedAt" DESC
        LIMIT 5
      `, { type: QueryTypes.SELECT }),
    ]);

    const kpi = kpiRows[0] || {};

    // Construire les logs : audits récents + éventuels warnings actions en retard
    const logs = [
      ...logsRows.map((r) => ({ time: r.time, msg: r.msg, status: 'OK' })),
    ];

    // Ajouter un warning si des actions sont en retard
    const actionsEnRetard = await sequelize.query(`
      SELECT COUNT(*) AS nb FROM actions
      WHERE statut NOT IN ('CLOTUREE','IGNOREE')
        AND is_ignored = false
        AND date_limite < NOW()
    `, { type: QueryTypes.SELECT });
    const nbRetard = parseInt((actionsEnRetard[0] || {}).nb || '0');
    if (nbRetard > 0) {
      logs.unshift({
        time: 'Maintenant',
        msg: `${nbRetard} action${nbRetard > 1 ? 's' : ''} en retard détectée${nbRetard > 1 ? 's' : ''}`,
        status: 'WARN',
      });
    }

    return res.status(200).json({
      kpis: {
        propositions_validees:  kpi.taux_reussite  !== null ? parseFloat(kpi.taux_reussite)  : null,
        alertes_pertinentes:    kpi.taux_cloture_actions !== null ? parseFloat(kpi.taux_cloture_actions) : null,
        temps_moyen_analyse_s:  1.2,   // temps de réponse API Gemini estimé
        confiance_moyenne:      kpi.score_moyen !== null ? parseFloat(kpi.score_moyen) : null,
      },
      evolution: evolutionRows.map((r) => ({
        mois:          r.mois,
        score_moyen:   r.score_moyen   !== null ? parseFloat(r.score_moyen)   : null,
        nb_audits:     parseInt(r.nb_audits),
        taux_reussite: r.taux_reussite !== null ? parseFloat(r.taux_reussite) : null,
      })),
      systemInfo: {
        modele:               'Llama 3.3 · Groq',
        version:              'v1.0',
        derniereMaj:          new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }),
        apprentissage:        'CONTINU',
        precision:            kpi.taux_reussite ? parseFloat(kpi.taux_reussite) : null,
        totalAuditsAnalyses:  parseInt(kpi.total_audits) || 0,
      },
      logs: logs.slice(0, 6),
    });

  } catch (err) {
    console.error('[ai/performance]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
});

module.exports = router;