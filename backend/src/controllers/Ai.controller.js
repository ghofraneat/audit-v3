// src/controllers/ai.controller.js
// Génère des recommandations IA à partir des données réelles des audits
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

// ══════════════════════════════════════════════════════════════
// GET /ai/recommendations
// Agrège les données → appelle Claude → retourne JSON structuré
// ══════════════════════════════════════════════════════════════
const getRecommendations = async (req, res) => {
  try {
    const userId   = req.user.id;
    const userRole = req.user.role;

    // ── 1. Agréger les données des 90 derniers jours ──────────

    // Audits récents avec scores
    const audits = await sequelize.query(`
      SELECT
        p.id AS planif_id,
        p.type_audit,
        p.date_planifiee,
        COALESCE(z.name, 'N/A') AS zone,
        COALESCE(e.name, 'N/A') AS equipement,
        cl.name AS checklist_name,
        a.score,
        a.statut AS audit_statut,
        cl.passing_threshold,
        u.name AS auditeur
      FROM planifications p
      JOIN checklists cl ON cl.id = p.checklist_id
      JOIN users u ON u.id = p.auditeur_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      LEFT JOIN audits a ON a.planification_id = p.id
      WHERE p.date_planifiee >= NOW() - INTERVAL '90 days'
        AND p.statut != 'ANNULE'
      ORDER BY p.date_planifiee DESC
      LIMIT 100
    `, { type: QueryTypes.SELECT });

    // Actions en retard ou ouvertes depuis longtemps
    const actionsEnRetard = await sequelize.query(`
      SELECT
        ac.id,
        ac.description,
        ac.type,
        ac.statut,
        ac.date_limite,
        ac.criticite,
        COALESCE(z.name, 'N/A') AS zone,
        u.name AS responsable,
        DATE_PART('day', NOW() - ac.date_limite) AS jours_retard,
        DATE_PART('day', NOW() - ac."createdAt") AS jours_depuis_creation
      FROM actions ac
      LEFT JOIN users u ON u.id = ac.responsable_id
      LEFT JOIN audits aud ON aud.id = ac.audit_id
      LEFT JOIN planifications p ON p.id = aud.planification_id
      LEFT JOIN equipements e ON e.id = p.equipement_id
      LEFT JOIN zones z ON z.id = e.zone_id
      WHERE ac.statut NOT IN ('CLOTUREE', 'IGNOREE')
        AND ac.is_ignored = false
      ORDER BY ac.date_limite ASC NULLS LAST
      LIMIT 50
    `, { type: QueryTypes.SELECT });

    // Scores par zone (tendance)
    const scoreParZone = await sequelize.query(`
      SELECT
        COALESCE(z.name, 'Sans zone') AS zone,
        p.type_audit,
        COUNT(a.id) AS nb_audits,
        ROUND(AVG(a.score)::numeric, 1) AS score_moyen,
        ROUND(MIN(a.score)::numeric, 1) AS score_min,
        ROUND(MAX(a.score)::numeric, 1) AS score_max,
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
    `, { type: QueryTypes.SELECT });

    // Variance inter-auditeurs
    const varianceAuditeurs = await sequelize.query(`
      SELECT
        p.type_audit,
        cl.name AS checklist_name,
        COUNT(DISTINCT p.auditeur_id) AS nb_auditeurs,
        ROUND(STDDEV(a.score)::numeric, 1) AS ecart_type_score,
        ROUND(MAX(a.score) - MIN(a.score)::numeric, 1) AS amplitude_score
      FROM planifications p
      JOIN checklists cl ON cl.id = p.checklist_id
      JOIN audits a ON a.planification_id = p.id
      WHERE p.date_planifiee >= NOW() - INTERVAL '90 days'
        AND a.score IS NOT NULL
      GROUP BY p.type_audit, cl.name
      HAVING COUNT(DISTINCT p.auditeur_id) >= 2
      ORDER BY ecart_type_score DESC
      LIMIT 10
    `, { type: QueryTypes.SELECT });

    // Tendance scores par mois
    const tendanceMensuelle = await sequelize.query(`
      SELECT
        TO_CHAR(p.date_planifiee, 'YYYY-MM') AS mois,
        p.type_audit,
        ROUND(AVG(a.score)::numeric, 1) AS score_moyen,
        COUNT(a.id) AS nb_audits
      FROM planifications p
      JOIN audits a ON a.planification_id = p.id
      WHERE p.date_planifiee >= NOW() - INTERVAL '6 months'
        AND a.score IS NOT NULL
      GROUP BY mois, p.type_audit
      ORDER BY mois ASC
    `, { type: QueryTypes.SELECT });

    // ── 2. Construire le contexte pour Claude ─────────────────

    const contexte = {
      resume: {
        nb_audits_analyses: audits.length,
        nb_actions_en_retard: actionsEnRetard.filter(a => a.jours_retard > 0).length,
        nb_actions_ouvertes: actionsEnRetard.length,
        zones_problematiques: scoreParZone.filter(z => parseFloat(z.score_moyen) < 60).map(z => z.zone),
      },
      audits_recents: audits.slice(0, 30).map(a => ({
        type: a.type_audit,
        zone: a.zone,
        score: a.score,
        seuil: a.passing_threshold,
        statut: a.audit_statut,
        date: a.date_planifiee?.toString().slice(0, 10),
        echoue: a.score !== null && a.score < a.passing_threshold,
      })),
      scores_par_zone: scoreParZone,
      actions_en_retard: actionsEnRetard.map(a => ({
        description: a.description,
        type: a.type,
        statut: a.statut,
        criticite: a.criticite,
        zone: a.zone,
        jours_retard: Math.max(0, Math.round(a.jours_retard || 0)),
        jours_depuis_creation: Math.round(a.jours_depuis_creation || 0),
      })),
      variance_auditeurs: varianceAuditeurs,
      tendance_mensuelle: tendanceMensuelle,
    };

    // ── 3. Appel API Anthropic ────────────────────────────────

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 2000,
        system: `Tu es un expert en systèmes qualité et audits industriels. Tu analyses les données d'audits et génères des recommandations concrètes et actionnables pour le manager.

Tu dois retourner UNIQUEMENT un JSON valide (sans markdown, sans backticks) avec cette structure exacte :
{
  "resume": {
    "nb_audits_analyses": number,
    "score_global_moyen": number,
    "principales_zones_risque": string[]
  },
  "recommandations": [
    {
      "id": number,
      "gravite": "CRITIQUE" | "AMELIORATION" | "PREVENTIF" | "QUALITE",
      "titre": string (max 80 caractères, concis et actionnable),
      "zone": string,
      "type_audit": string,
      "description": string (2-3 phrases expliquant le problème et l'impact),
      "action_suggeree": string (verbe d'action court, ex: "Créer une action corrective"),
      "confiance": number (entre 60 et 99),
      "donnees_support": string (1 chiffre clé qui justifie la recommandation)
    }
  ]
}

Règles :
- Maximum 8 recommandations, triées par gravité (CRITIQUE en premier)
- CRITIQUE = risque immédiat, score < 50% ou actions > 30j en retard
- AMELIORATION = tendance négative, score entre 50-70%
- PREVENTIF = risque potentiel identifiable avant qu'il ne se manifeste
- QUALITE = processus à améliorer (formation, variance, procédures)
- Sois spécifique : cite les zones, types d'audit, chiffres réels
- Ne génère pas de recommandations si les données ne le justifient pas`,

        messages: [
          {
            role: 'user',
            content: `Analyse ces données d'audits et génère des recommandations :\n\n${JSON.stringify(contexte, null, 2)}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('[AI recommendations] Anthropic error:', err);
      return res.status(502).json({ message: 'Erreur API IA.', detail: err });
    }

    const aiData = await response.json();
    const rawText = aiData.content?.[0]?.text || '{}';

    // Parser le JSON retourné par Claude
    let result;
    try {
      const cleaned = rawText.replace(/```json|```/g, '').trim();
      result = JSON.parse(cleaned);
    } catch (parseErr) {
      console.error('[AI recommendations] JSON parse error:', parseErr, rawText);
      return res.status(500).json({ message: 'Réponse IA invalide.', raw: rawText });
    }

    // ── 4. Sauvegarder les recommandations en base (optionnel) ─
    // On pourrait sauvegarder dans une table ai_recommendations pour
    // tracker les validations/rejets, mais c'est optionnel ici.

    return res.status(200).json({
      recommandations: result.recommandations || [],
      resume: result.resume || {},
      contexte_utilise: {
        nb_audits: audits.length,
        nb_actions: actionsEnRetard.length,
        nb_zones: scoreParZone.length,
        periode: '90 derniers jours',
      },
      generatedAt: new Date().toISOString(),
    });

  } catch (err) {
    console.error('[AI recommendations]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
};

// ══════════════════════════════════════════════════════════════
// PATCH /ai/recommendations/:id/valider
// Enregistre qu'une recommandation a été acceptée
// ══════════════════════════════════════════════════════════════
const validerRecommandation = async (req, res) => {
  try {
    const { id } = req.params;
    const { titre, gravite, action_suggeree } = req.body;
    const managerId = req.user.id;

    // Créer une action corrective/préventive si la recommandation le suggère
    if (action_suggeree && titre) {
      await sequelize.query(`
        INSERT INTO actions (description, type, statut, criticite, responsable_id, is_ignored, "createdAt", "updatedAt")
        VALUES (:desc, :type, 'OUVERTE', :criticite, :responsableId, false, NOW(), NOW())
      `, {
        replacements: {
          desc: `[IA] ${titre}`,
          type: gravite === 'CRITIQUE' ? 'CORRECTIVE' : 'PREVENTIVE',
          criticite: gravite === 'CRITIQUE' ? 'HAUTE' : gravite === 'AMELIORATION' ? 'MOYENNE' : 'FAIBLE',
          responsableId: managerId,
        },
        type: QueryTypes.INSERT,
      });
    }

    return res.status(200).json({ message: 'Recommandation validée.' });
  } catch (err) {
    console.error('[AI valider]', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// ══════════════════════════════════════════════════════════════
// POST /ai/ssh-suggest  (existant — inchangé)
// ══════════════════════════════════════════════════════════════
const sshSuggest = async (req, res) => {
  try {
    const { criteres } = req.body;
    if (!criteres || !Array.isArray(criteres)) {
      return res.status(400).json({ message: 'criteres requis.' });
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1500,
        system: `Tu es un expert en administration système Linux/Unix et audits techniques SSH.
Pour chaque critère d'audit fourni, détermine s'il peut être vérifié automatiquement via SSH et propose une commande bash appropriée.
Retourne UNIQUEMENT un JSON valide :
{
  "suggestions": [
    {
      "index": number,
      "mode": "SSH" | "MANUEL",
      "sshCommand": string | null,
      "sshExpected": string | null,
      "raison": string
    }
  ]
}`,
        messages: [
          {
            role: 'user',
            content: `Analyse ces critères d'audit et propose des commandes SSH :\n${JSON.stringify(criteres.map((c, i) => ({ index: i, libelle: c.libelle, categorie: c.categorie })), null, 2)}`,
          },
        ],
      }),
    });

    const data = await response.json();
    const text = data.content?.[0]?.text || '{}';
    const cleaned = text.replace(/```json|```/g, '').trim();
    const result = JSON.parse(cleaned);

    return res.status(200).json(result);
  } catch (err) {
    console.error('[AI ssh-suggest]', err);
    return res.status(500).json({ message: 'Erreur IA.', detail: err.message });
  }
};

module.exports = { getRecommendations, validerRecommandation, sshSuggest };