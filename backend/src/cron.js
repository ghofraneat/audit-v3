// src/cron.js
// ══════════════════════════════════════════════════════════════
//  Tâches planifiées — notifications automatiques
//  À importer dans app.js / server.js au démarrage
//
//  Usage dans app.js :
//    require('./cron');
// ══════════════════════════════════════════════════════════════
const { checkActionsEnRetard } = require('./services/notification.service');

// ── Vérification actions en retard toutes les heures ─────────
function startCron() {
  console.log('[cron] Démarrage des tâches planifiées...');

  // Immédiatement au démarrage
  setTimeout(() => {
    checkActionsEnRetard().catch(err =>
      console.error('[cron] checkActionsEnRetard init error:', err.message)
    );
  }, 10000); // 10s après démarrage serveur

  // Puis toutes les heures
  setInterval(() => {
    checkActionsEnRetard().catch(err =>
      console.error('[cron] checkActionsEnRetard error:', err.message)
    );
  }, 60 * 60 * 1000); // 1 heure

  console.log('[cron] ✅ Tâches planifiées actives :');
  console.log('[cron]   - Actions en retard : toutes les heures');
}

module.exports = { startCron };
