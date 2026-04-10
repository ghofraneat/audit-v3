// src/controllers/chatbot.controller.js
// Chatbot intelligent basé sur les données réelles de la plateforme
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

const chatbot = async (req, res) => {
  try {
    const { message } = req.body;
    const userId   = req.user.id;
    const userRole = req.user.role;
    const msg      = (message || '').toLowerCase().trim();

    // ── Charger le contexte de la plateforme ──────────────────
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
      GROUP BY c.libelle
      ORDER BY nb DESC
      LIMIT 5
    `, { type: QueryTypes.SELECT });

    const actionsRetard = await sequelize.query(`
      SELECT COUNT(*) AS nb
      FROM actions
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
      WHERE p.date_planifiee >= NOW()
        AND p.statut != 'ANNULE'
      ORDER BY p.date_planifiee ASC
      LIMIT 3
    `, { type: QueryTypes.SELECT });

    const zonesProblem = await sequelize.query(`
      SELECT COALESCE(z.name,'Sans zone') AS zone, COUNT(ra.id) AS nb_nc
      FROM resultats_audit ra
      JOIN audits a ON a.id = ra.audit_id
      JOIN planifications p ON p.id = a.planification_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      WHERE ra.reponse = 'NON_CONFORME'
      GROUP BY z.name
      ORDER BY nb_nc DESC
      LIMIT 3
    `, { type: QueryTypes.SELECT });

    // ── Analyse du message et construction de la réponse ─────
    let reply = '';

    // Salutations
    if (/^(bonjour|salut|hello|bonsoir|salam|hi|hey)/.test(msg)) {
      reply = `👋 Bonjour ! Je suis votre assistant AuditPro360.\n\nJe peux vous aider avec :\n• 📊 Les statistiques de vos audits\n• ⚠️ Les non-conformités détectées\n• 🚩 Le suivi des actions correctives\n• 📅 Les prochaines planifications\n• 🗺️ Les zones à risque\n\nQue souhaitez-vous savoir ?`;
    }

    // Score / conformité
    else if (/score|conformit|taux|performance|résultat|bilan/.test(msg)) {
      const score = parseFloat(kpis.score_moyen) || 0;
      const niveau = score >= 80 ? '🟢 Excellent' : score >= 60 ? '🟡 Acceptable' : '🔴 Critique';
      reply = `📊 **Score de conformité global : ${score}%** — ${niveau}\n\n` +
        `• ✅ Audits clôturés : ${kpis.audits_clotures}\n` +
        `• 🔄 En cours : ${kpis.audits_en_cours}\n` +
        `• ⚠️ Non-conformités : ${kpis.total_nc}\n` +
        `• 🚩 Actions ouvertes : ${kpis.actions_ouvertes}\n\n` +
        (score < 60 ? '⚠️ Le score est critique. Je recommande de prioriser les actions correctives immédiatement.' :
         score < 80 ? '💡 Des améliorations sont possibles. Concentrez-vous sur les NC majeures.' :
         '🎉 Excellent niveau de conformité ! Continuez ainsi.');
    }

    // Non-conformités
    else if (/non.conform|nc|défaut|anomalie|problème|écart/.test(msg)) {
      const ncList = ncRecentes.map((nc, i) =>
        `  ${i+1}. ${nc.libelle} (${nc.nb} fois)`
      ).join('\n');
      reply = `⚠️ **${kpis.total_nc} non-conformités** détectées au total.\n\n` +
        `**Top 5 NC les plus récurrentes :**\n${ncList || '  Aucune NC récurrente.'}\n\n` +
        `**Zones les plus touchées :**\n` +
        zonesProblem.map(z => `  • ${z.zone} : ${z.nb_nc} NC`).join('\n');
    }

    // Actions
    else if (/action|correc|tâche|retard|délai/.test(msg)) {
      const retard = parseInt(actionsRetard[0]?.nb) || 0;
      reply = `🚩 **Plan d'actions :**\n\n` +
        `• Actions ouvertes : **${kpis.actions_ouvertes}**\n` +
        `• Actions clôturées : **${kpis.actions_cloturees}**\n` +
        `• ⏰ En retard : **${retard}**\n\n` +
        (retard > 0
          ? `⚠️ ${retard} action(s) dépassent leur date limite ! Allez dans "Mon Tracker" pour les traiter.`
          : '✅ Toutes les actions sont dans les délais.');
    }

    // Planification / prochains audits
    else if (/planif|prochain|audit|mission|calendrier|programme/.test(msg)) {
      if (prochainAudit.length === 0) {
        reply = '📅 Aucun audit planifié prochainement.';
      } else {
        const liste = prochainAudit.map(p => {
          const date = new Date(p.date_planifiee).toLocaleDateString('fr-FR');
          return `  • ${date} — ${p.type_audit} — ${p.zone} — 👤 ${p.auditeur}`;
        }).join('\n');
        reply = `📅 **Prochains audits planifiés :**\n\n${liste}`;
      }
    }

    // Zones à risque
    else if (/zone|secteur|site|area|risque/.test(msg)) {
      if (zonesProblem.length === 0) {
        reply = '🗺️ Aucune zone à risque identifiée. Tout est conforme !';
      } else {
        const liste = zonesProblem.map((z, i) =>
          `  ${i+1}. **${z.zone}** — ${z.nb_nc} non-conformités`
        ).join('\n');
        reply = `🗺️ **Zones à risque (par nombre de NC) :**\n\n${liste}\n\n` +
          `💡 Concentrez vos prochains audits sur ces zones prioritaires.`;
      }
    }

    // Recommandations
    else if (/recommand|conseil|améliorer|que faire|aide|suggestion/.test(msg)) {
      const score = parseFloat(kpis.score_moyen) || 0;
      const retard = parseInt(actionsRetard[0]?.nb) || 0;
      const recs = [];
      if (retard > 0) recs.push(`⏰ Traiter les ${retard} action(s) en retard en priorité`);
      if (parseInt(kpis.total_nc) > 10) recs.push(`⚠️ ${kpis.total_nc} NC actives — planifier des audits de suivi`);
      if (score < 70) recs.push(`📈 Score ${score}% — former les équipes sur les points faibles`);
      if (zonesProblem.length > 0) recs.push(`🗺️ Renforcer les contrôles sur : ${zonesProblem[0].zone}`);
      recs.push(`📅 Maintenir un rythme régulier d'audits planifiés`);

      reply = `💡 **Recommandations basées sur vos données :**\n\n` +
        recs.map((r, i) => `${i+1}. ${r}`).join('\n');
    }

    // Résumé général
    else if (/résumé|synthèse|rapport|bilan|overview|situation/.test(msg)) {
      const score = parseFloat(kpis.score_moyen) || 0;
      const retard = parseInt(actionsRetard[0]?.nb) || 0;
      reply = `📋 **Synthèse de votre plateforme AuditPro360 :**\n\n` +
        `📊 Score global : **${score}%**\n` +
        `✅ Audits réalisés : **${kpis.total_audits}** (${kpis.audits_clotures} clôturés)\n` +
        `⚠️ Non-conformités : **${kpis.total_nc}**\n` +
        `🚩 Actions ouvertes : **${kpis.actions_ouvertes}** (${retard} en retard)\n` +
        `📅 Prochains audits : **${prochainAudit.length}** planifiés\n\n` +
        (zonesProblem.length > 0
          ? `🗺️ Zone la plus touchée : **${zonesProblem[0].zone}** (${zonesProblem[0].nb_nc} NC)`
          : '✅ Aucune zone critique identifiée.');
    }

    // Message non reconnu
    else {
      reply = `🤖 Je n'ai pas compris votre question. Voici ce que je peux faire :\n\n` +
        `• Tapez **"score"** → Score de conformité global\n` +
        `• Tapez **"NC"** → Non-conformités détectées\n` +
        `• Tapez **"actions"** → Suivi des actions correctives\n` +
        `• Tapez **"planification"** → Prochains audits\n` +
        `• Tapez **"zones"** → Zones à risque\n` +
        `• Tapez **"recommandations"** → Conseils personnalisés\n` +
        `• Tapez **"résumé"** → Synthèse complète`;
    }

    return res.json({ reply });

  } catch (err) {
    console.error('[chatbot]', err);
    return res.status(500).json({ reply: '❌ Erreur interne. Veuillez réessayer.' });
  }
};

module.exports = { chatbot };