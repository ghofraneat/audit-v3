const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

// 1. Démarrer l'audit (quand on clique sur "Lancer")
const demarrerAudit = async (req, res) => {
  try {
    const { planification_id } = req.body;
    const auditeur_id = req.user.id;

    // Récupérer les infos de la planification
    const [planif] = await sequelize.query(
      `SELECT checklist_id, type_audit FROM planifications WHERE id = :id`,
      { replacements: { id: planification_id }, type: QueryTypes.SELECT }
    );

    if (!planif) return res.status(404).json({ message: "Planification introuvable" });

    // Créer l'entrée dans la table 'audits'
    const [audit] = await sequelize.query(
      `INSERT INTO audits (planification_id, auditeur_id, type_audit, statut, started_at)
       VALUES (:planifId, :auditeurId, :type, 'EN_COURS', NOW())
       RETURNING id`,
      {
        replacements: { planifId: planification_id, auditeurId: auditeur_id, type: planif.type_audit },
        type: QueryTypes.INSERT
      }
    );

    const auditId = audit[0].id;

    // Initialiser les 'resultats_audit' pour chaque critère de la checklist
    await sequelize.query(
      `INSERT INTO resultats_audit (audit_id, critere_id, reponse, points_obtenus)
       SELECT :auditId, id, 'NA', 0 FROM criteres WHERE checklist_id = :checklistId`,
      { replacements: { auditId, checklistId: planif.checklist_id }, type: QueryTypes.INSERT }
    );

    res.status(201).json({ message: "Audit démarré", audit_id: auditId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 2. Récupérer les lignes de l'audit pour l'affichage (Ligne par ligne)
const getLignesAudit = async (req, res) => {
  try {
    const { audit_id } = req.params;
    const lignes = await sequelize.query(
      `SELECT 
        ra.id as resultat_id,
        c.categorie, 
        c.libelle as action, 
        c.coefficient,
        ra.reponse,
        ra.commentaire
       FROM resultats_audit ra
       JOIN criteres c ON c.id = ra.critere_id
       WHERE ra.audit_id = :audit_id
       ORDER BY c.ordre`,
      { replacements: { audit_id }, type: QueryTypes.SELECT }
    );
    res.json(lignes);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 3. Valider une ligne (quand l'auditeur coche 1, 0 ou Non existe)
const validerLigne = async (req, res) => {
  try {
    const { resultat_id, reponse, commentaire } = req.body;
    
    // Logique de points (ex: si CONFORME -> points = coefficient)
    // Dans ton image, 1 = OK, 0 = NOK. On peut mapper CONFORME/NON_CONFORME
    
    await sequelize.query(
      `UPDATE resultats_audit 
       SET reponse = :reponse, commentaire = :commentaire, checked_at = NOW()
       WHERE id = :resultat_id`,
      { replacements: { resultat_id, reponse, commentaire }, type: QueryTypes.UPDATE }
    );

    res.json({ message: "Ligne mise à jour" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { demarrerAudit, getLignesAudit, validerLigne };