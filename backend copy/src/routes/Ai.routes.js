// src/routes/ai.routes.js
// Moteur de décision SSH universel pour audits industriels
// Fonctionne sans API externe — analyse sémantique locale
const express = require('express');
const { authenticateToken, requireRole } = require('./auth.routes');

const router    = express.Router();
const canManage = requireRole('ADMIN', 'MANAGER');

// ══════════════════════════════════════════════════════════════
//  MOTEUR DE DÉCISION SSH vs MANUEL
//
//  Principe : un critère est SSH si et seulement si sa
//  vérification peut être faite par une commande Linux
//  sur un système distant (testeur, serveur, machine).
//
//  Un critère est MANUEL si la vérification nécessite
//  une présence physique, un sens humain, ou un outil
//  de mesure non connecté.
// ══════════════════════════════════════════════════════════════

// ── Règles SSH avec commandes générées ───────────────────────
const SSH_RULES = [

  // ── Système & processus ──────────────────────────────────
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

  // ── Réseau & connectivité ────────────────────────────────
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

  // ── Sécurité système ─────────────────────────────────────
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
    patterns: ['mot de passe', 'password policy', 'politique de mot de passe', 'expiration mdp',
               'age du mot de passe'],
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
    patterns: ['antivirus', 'antimalware', 'scan virus', 'protection malware',
               'clamav', 'sécurité antivirus'],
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

  // ── Applications & logiciels ─────────────────────────────
  {
    patterns: ['version logiciel', 'version application', 'version programme', 'version installée',
               'version du logiciel', 'logiciel à jour', 'version firmware'],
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
    patterns: ['sauvegarde', 'backup', 'restauration', 'plan de sauvegarde',
               'dernière sauvegarde', 'backup récent'],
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
    patterns: ['file de messages', 'queue', 'messagerie', 'rabbitmq', 'kafka', 'redis',
               'cache', 'redis accessible'],
    sshCommand:  'systemctl status redis 2>/dev/null || systemctl status rabbitmq-server 2>/dev/null | grep Active',
    sshExpected: 'Active: active (running)',
  },

  // ── Compteurs & métriques industrielles ──────────────────
  {
    patterns: ['compteur', 'counter', 'nombre de cycles', 'cycles effectués',
               'compteur interface', 'compteur utilisation'],
    sshCommand:  'cat /opt/testeur/counter.txt 2>/dev/null || cat /var/log/testeur/usage.log | tail -1',
    sshExpected: 'valeur < seuil maximum défini',
  },
  {
    patterns: ["date d'étalonnage", 'étalonnage', 'calibration', 'date calibration',
               'dernière calibration', 'prochain étalonnage'],
    sshCommand:  'cat /opt/testeur/calibration.conf 2>/dev/null | grep "last_date"',
    sshExpected: 'date < 12 mois',
  },
  {
    patterns: ['date de préventif', 'maintenance préventive', 'dernier préventif',
               'préventif planifié', 'prochaine maintenance'],
    sshCommand:  'cat /opt/maintenance/preventif.log 2>/dev/null | tail -3',
    sshExpected: 'maintenance effectuée dans les délais',
  },
  {
    patterns: ['température système', 'température machine', 'surchauffe', 'thermal',
               'capteur température', 'sensor température'],
    sshCommand:  'sensors 2>/dev/null | grep -E "temp|Temp" | awk \'{print $1,$2}\'',
    sshExpected: 'températures < seuil critique (80°C)',
  },
  {
    patterns: ['ventilateur logiciel', 'fan speed', 'vitesse ventilateur logiciel',
               'monitoring ventilateur'],
    sshCommand:  'sensors 2>/dev/null | grep -i fan | awk \'{print $1,$2}\'',
    sshExpected: 'vitesse ventilateur > 0 RPM',
  },

  // ── Synchronisation & temps ──────────────────────────────
  {
    patterns: ['synchronisation', 'ntp', 'heure synchronisée', 'horloge système',
               'date système', 'heure correcte', 'timezone'],
    sshCommand:  'timedatectl | grep -E "synchronized|NTP|Local time"',
    sshExpected: 'System clock synchronized: yes',
  },

  // ── Configuration système ────────────────────────────────
  {
    patterns: ['configuration système', 'paramètre système', 'variable système',
               'fichier configuration', 'config présente', 'paramétrage'],
    sshCommand:  'cat /etc/<config_file> | grep -v "^#" | grep -v "^$"',
    sshExpected: 'paramètres conformes aux standards',
  },
  {
    patterns: ['script démarrage', 'autostart', 'démarrage automatique', 'cron job',
               'tâche planifiée', 'crontab'],
    sshCommand:  'crontab -l 2>/dev/null && ls /etc/cron.d/ 2>/dev/null',
    sshExpected: 'tâches planifiées conformes',
  },
];

// ── Patterns TOUJOURS manuels (inspection physique) ──────────
const ALWAYS_MANUAL_PATTERNS = [
  // Inspection visuelle
  'visuel', 'inspection visuelle', 'aspect visuel', 'observer', 'vérifier visuellement',
  'contrôle visuel', 'examen visuel',
  // Physique mécanique
  'fixation', 'serrage', 'vis', 'boulon', 'écrou', 'assemblage mécanique',
  'montage', 'démontage', 'installation physique',
  'capot', 'porte', 'fermeture', 'ouverture mécanique', 'verrou',
  'câblage', 'cablage', 'goulotte', 'chemin de câble', 'nappe', 'connecteur physique',
  'adaptateur physique', 'prise', 'fiche',
  // Propreté & 5S
  'propreté', 'nettoyage', 'poussière', 'saleté', '5s', 'rangement', 'ordre',
  'nettoyé', 'propre', 'trace', 'tache',
  // Étiquetage & documentation papier
  'étiquette', 'étiquetage', 'marquage', 'identification physique',
  'label', 'plaque', 'affichage physique', 'panneau',
  'document papier', 'registre papier', 'fiche papier', 'formulaire',
  'signature', 'visa',
  // Mesure physique
  'étalonnage physique', 'mesure physique', 'calibration physique',
  'outil de mesure', 'instrument', 'métrologie',
  // Sécurité physique
  'extincteur', 'incendie', 'évacuation', 'sortie de secours',
  'badge', 'accès physique', 'contrôle accès physique',
  'alarme incendie', 'détecteur fumée',
  // Composants physiques spécifiques
  'ventilateur physique', 'grille ventilo', 'grille de ventilation',
  'radiateur', 'dissipateur thermique',
  'pin', 'bouchon', 'cache', 'capuchon',
  'vérin', 'bras', 'posage', 'gabarit',
  'fibox', 'caisson', 'baie physique',
  'sma', 'db9', 'rj45', 'rj11', 'connecteur sma',
  // Formation & humain
  'formation', 'habilitation', 'compétence', 'qualification',
  'sensibilisation', 'consigne affichée',
  // Environnement
  'température ambiante', 'hygrométrie', 'humidité ambiante',
  'éclairage', 'bruit ambiant', 'vibration',
];

// ── Normalisation texte ───────────────────────────────────────
function normalize(text) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // supprimer accents
    .replace(/['']/g, "'");
}

// ── Analyse d'un libellé ──────────────────────────────────────
function analyzeLibelle(libelle) {
  const norm = normalize(libelle);

  // 1. Vérifier MANUEL en priorité (inspection physique = jamais SSH)
  const isManual = ALWAYS_MANUAL_PATTERNS.some(p => norm.includes(normalize(p)));
  if (isManual) {
    return { mode: 'MANUEL', sshCommand: '', sshExpected: '' };
  }

  // 2. Chercher règle SSH correspondante
  for (const rule of SSH_RULES) {
    const match = rule.patterns.some(p => norm.includes(normalize(p)));
    if (match) {
      return {
        mode:        'SSH',
        sshCommand:  rule.sshCommand,
        sshExpected: rule.sshExpected,
      };
    }
  }

  // 3. Heuristiques supplémentaires
  // Si le libellé contient "logiciel", "système", "serveur", "réseau" → SSH probable
  const sshHints = ['logiciel', 'systeme', 'serveur', 'reseau', 'base de donnees',
                    'application', 'programme', 'script', 'daemon', 'process',
                    'automatique', 'monitoring', 'supervision'];
  const hasSshHint = sshHints.some(h => norm.includes(h));

  if (hasSshHint) {
    return {
      mode:        'SSH',
      sshCommand:  'systemctl status <service> | grep Active',
      sshExpected: 'active (running)',
    };
  }

  // 4. Par défaut MANUEL — plus sûr pour les audits industriels
  return { mode: 'MANUEL', sshCommand: '', sshExpected: '' };
}

// ── Calcul du score de confiance ─────────────────────────────
function getConfidence(libelle, mode) {
  const norm = normalize(libelle);
  if (mode === 'SSH') {
    // Vérifier si une règle SSH précise a matché
    for (const rule of SSH_RULES) {
      if (rule.patterns.some(p => norm.includes(normalize(p)))) return 'HAUTE';
    }
    return 'MOYENNE';
  }
  // Manuel
  const isExplicitManual = ALWAYS_MANUAL_PATTERNS.some(p => norm.includes(normalize(p)));
  return isExplicitManual ? 'HAUTE' : 'MOYENNE';
}

// POST /api/ai/ssh-suggest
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

module.exports = router;