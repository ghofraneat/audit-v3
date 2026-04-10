// src/controllers/chatbot.controller.js
// Chatbot intelligent avec Groq AI (LLaMA 3) + données réelles de la plateforme
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

const chatbot = async (req, res) => {
  try {
    const { message, history = [] } = req.body;
    const userId   = req.user.id;
    const userRole = req.user.role;
    const msg      = (message || '').trim();

    if (!msg) {
      return res.json({ reply: '❓ Veuillez poser une question.' });
    }

    // ── 1. Vérifier la clé API ───────────────────────────────
    const groqKey = process.env.GROQ_API_KEY;
    if (!groqKey) {
      console.error('[chatbot] GROQ_API_KEY manquante dans .env');
      return res.json({ reply: '❌ Configuration manquante : GROQ_API_KEY introuvable.' });
    }

    // ── 2. Charger les données réelles de la plateforme ──────
    const [kpis] = await sequelize.query(`
      SELECT
        COALESCE(ROUND(AVG(a.score)::numeric,1),0)                        AS score_moyen,
        COUNT(DISTINCT a.id)                                               AS total_audits,
        COUNT(DISTINCT a.id) FILTER (WHERE a.statut='EN_COURS')           AS audits_en_cours,
        COUNT(DISTINCT a.id) FILTER (WHERE a.statut='CLOTURE')            AS audits_clotures,
        COUNT(DISTINCT ra.id) FILTER (WHERE ra.reponse='NON_CONFORME')    AS total_nc,
        COUNT(DISTINCT act.id) FILTER (WHERE act.statut!='CLOTUREE' AND NOT act.is_ignored) AS actions_ouvertes,
        COUNT(DISTINCT act.id) FILTER (WHERE act.statut='CLOTUREE')       AS actions_cloturees
      FROM audits a
      LEFT JOIN resultats_audit ra ON ra.audit_id = a.id
      LEFT JOIN actions act        ON act.audit_id = a.id
    `, { type: QueryTypes.SELECT });

    const ncRecentes = await sequelize.query(`
      SELECT c.libelle, COUNT(*) AS nb
      FROM resultats_audit ra
      JOIN criteres c ON c.id = ra.critere_id
      WHERE ra.reponse = 'NON_CONFORME'
      GROUP BY c.libelle ORDER BY nb DESC LIMIT 5
    `, { type: QueryTypes.SELECT });

    const actionsRetard = await sequelize.query(`
      SELECT COUNT(*) AS nb FROM actions
      WHERE statut IN ('OUVERTE','EN_COURS')
        AND date_limite < NOW()
        AND date_limite IS NOT NULL
        AND NOT is_ignored
    `, { type: QueryTypes.SELECT });

    const prochainAudit = await sequelize.query(`
      SELECT p.date_planifiee, u.name AS auditeur,
             COALESCE(z.name,'N/A') AS zone, p.type_audit
      FROM planifications p
      JOIN users u ON u.id = p.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      WHERE p.date_planifiee >= NOW() AND p.statut != 'ANNULE'
      ORDER BY p.date_planifiee ASC LIMIT 5
    `, { type: QueryTypes.SELECT });

    const zonesProblem = await sequelize.query(`
      SELECT COALESCE(z.name,'Sans zone') AS zone, COUNT(ra.id) AS nb_nc
      FROM resultats_audit ra
      JOIN audits a ON a.id = ra.audit_id
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      WHERE ra.reponse = 'NON_CONFORME'
      GROUP BY z.name ORDER BY nb_nc DESC LIMIT 5
    `, { type: QueryTypes.SELECT });

    const derniersAudits = await sequelize.query(`
      SELECT a.id, a.type_audit, a.score, a.statut,
             u.name AS auditeur, COALESCE(z.name,'N/A') AS zone,
             a.completed_at
      FROM audits a
      JOIN planifications p ON p.id = a.planification_id
      JOIN users u ON u.id = a.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      ORDER BY a.completed_at DESC NULLS LAST LIMIT 5
    `, { type: QueryTypes.SELECT });

    // ── 3. Construire le contexte système ────────────────────
    const contexte = `
Tu es l'assistant intelligent de la plateforme AuditPro360, un système de gestion d'audits industriels.
Tu parles UNIQUEMENT français et tu réponds de manière concise, professionnelle et utile.
Tu as accès aux données TEMPS RÉEL de la plateforme.

📊 KPIs GLOBAUX :
- Score de conformité moyen : ${kpis.score_moyen}%
- Total audits : ${kpis.total_audits} (${kpis.audits_en_cours} en cours, ${kpis.audits_clotures} clôturés)
- Non-conformités détectées : ${kpis.total_nc}
- Actions ouvertes : ${kpis.actions_ouvertes}
- Actions clôturées : ${kpis.actions_cloturees}
- Actions en retard : ${actionsRetard[0]?.nb || 0}

⚠️ TOP 5 NON-CONFORMITÉS RÉCURRENTES :
${ncRecentes.map((nc, i) => `${i+1}. ${nc.libelle} (${nc.nb} fois)`).join('\n') || 'Aucune'}

🗺️ ZONES LES PLUS TOUCHÉES :
${zonesProblem.map(z => `- ${z.zone} : ${z.nb_nc} NC`).join('\n') || 'Aucune zone critique'}

📅 PROCHAINS AUDITS PLANIFIÉS :
${prochainAudit.map(p => `- ${new Date(p.date_planifiee).toLocaleDateString('fr-FR')} : ${p.type_audit} — ${p.zone} — ${p.auditeur}`).join('\n') || 'Aucun audit planifié'}

📋 DERNIERS AUDITS :
${derniersAudits.map(a => `- ${a.type_audit} : ${a.score}% — ${a.zone} — ${a.auditeur} (${a.statut})`).join('\n') || 'Aucun'}

👤 UTILISATEUR CONNECTÉ : Rôle ${userRole}

INSTRUCTIONS :
- Réponds TOUJOURS en français
- Sois précis et utilise les données ci-dessus
- Si question hors contexte audit, redirige poliment vers les sujets de la plateforme
- Utilise des emojis pour rendre les réponses lisibles
- Garde tes réponses courtes (max 200 mots)
    `.trim();

    // ── 4. Construire l'historique de conversation ───────────
    const messages = [{ role: 'system', content: contexte }];

    if (Array.isArray(history) && history.length > 0) {
      for (const h of history.slice(-6)) {
        if (h.role && h.text) {
          messages.push({
            role: h.role === 'bot' ? 'assistant' : 'user',
            content: h.text,
          });
        }
      }
    }
    messages.push({ role: 'user', content: msg });

    // ── 5. Appel à l'API Groq ────────────────────────────────
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        max_tokens: 500,
        temperature: 0.7,
        messages,
      }),
    });

    // Log détaillé si erreur
    if (!response.ok) {
      const errorBody = await response.text();
      console.error('[chatbot] Groq API response body:', errorBody);
      throw new Error(`Groq API error: ${response.status} — ${errorBody}`);
    }

    const data = await response.json();

    // ── 6. Extraire la réponse correctement ──────────────────
    const reply = data?.choices?.[0]?.message?.content?.trim()
      || 'Je n\'ai pas pu générer une réponse.';

    console.log('[chatbot] ✅ Réponse Groq reçue :', reply.slice(0, 80) + '...');

    return res.json({ reply });

  } catch (err) {
    console.error('[chatbot]', err.message);
    return res.json({
      reply: '❌ Le service IA est temporairement indisponible.\n\nErreur : ' + err.message.slice(0, 150),
    });
  }
};

module.exports = { chatbot };