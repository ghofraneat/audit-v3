// src/controllers/settings.controller.js
const sequelize      = require('../config/database');
const { QueryTypes } = require('sequelize');

// Valeurs par défaut
const DEFAULTS = {
  two_factor_enabled: false,
  session_expiry:     '2h',
  email_on_accept:    true,
  email_on_refuse:    true,
  email_on_new_user:  true,
  ai_model:           'gemini-3.1-pro-preview',
  ai_threshold:       80,
  language:           'fr',
  timezone:           'Africa/Tunis',
  date_format:        'DD/MM/YYYY',
};

// GET /api/settings
const getSettings = async (req, res) => {
  try {
    const rows = await sequelize.query(
      `SELECT key, value FROM app_settings`,
      { type: QueryTypes.SELECT }
    );

    // Convertir array [{key, value}] → objet
    const settings = { ...DEFAULTS };
    rows.forEach(({ key, value }) => {
      try {
        settings[key] = JSON.parse(value);
      } catch {
        settings[key] = value;
      }
    });

    return res.status(200).json(settings);
  } catch (err) {
    console.error('[settingsController] getSettings error:', err);
    // Si la table n'existe pas encore → retourner les defaults
    return res.status(200).json(DEFAULTS);
  }
};

// PUT /api/settings
const updateSettings = async (req, res) => {
  try {
    const settings = req.body;

    // Créer la table si elle n'existe pas
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key   VARCHAR(100) PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `, { type: QueryTypes.RAW });

    // Upsert chaque paramètre
    for (const [key, value] of Object.entries(settings)) {
      await sequelize.query(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES (:key, :value, NOW())
         ON CONFLICT (key) DO UPDATE SET value = :value, updated_at = NOW()`,
        {
          replacements: { key, value: JSON.stringify(value) },
          type: QueryTypes.INSERT,
        }
      );
    }

    return res.status(200).json({ message: 'Paramètres enregistrés.' });
  } catch (err) {
    console.error('[settingsController] updateSettings error:', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

module.exports = { getSettings, updateSettings };