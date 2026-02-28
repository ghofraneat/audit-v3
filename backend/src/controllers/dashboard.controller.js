// ============================================================
//  src/controllers/dashboard.controller.js
// ============================================================

const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

const getDashboardStats = async (req, res) => {
  try {
    // 1. Calcul des métriques pour les cartes KPI
    const [stats] = await sequelize.query(
      `SELECT 
        (SELECT COUNT(*) FROM users) as totalUsers,
        (SELECT COUNT(*) FROM registration_requests WHERE status = 'PENDING') as pendingRequests,
        (SELECT COUNT(*) FROM users WHERE is_active = true) as activeAccounts,
        (SELECT COUNT(*) FROM registration_requests WHERE status = 'REFUSED') as refusedRequests`,
      { type: QueryTypes.SELECT }
    );

    // 2. Répartition par rôle (données réelles)
    const roleDistributionRaw = await sequelize.query(
      `SELECT 
        role as label, 
        COUNT(*) as count,
        (COUNT(*) * 100 / (SELECT COUNT(*) FROM users)) as pct
       FROM users 
       GROUP BY role`,
      { type: QueryTypes.SELECT }
    );

    // Ajout dynamique des couleurs selon le rôle
    const roleDistribution = roleDistributionRaw.map(role => ({
      ...role,
      color: getRoleColor(role.label)
    }));

    // 3. Activité récente (données réelles)
    const recentActivitiesRaw = await sequelize.query(
      `SELECT 
        CASE 
          WHEN status = 'ACCEPTED' THEN '✅'
          WHEN status = 'REFUSED' THEN '❌'
          ELSE '📝'
        END as icon,
        CONCAT(status, ' — ', first_name, ' ', last_name) as title,
        requested_role as desc,
        created_at as time
       FROM registration_requests 
       ORDER BY created_at DESC 
       LIMIT 4`,
      { type: QueryTypes.SELECT }
    );

    const recentActivities = recentActivitiesRaw.map(act => ({
        ...act,
        time: "Il y a un instant" // Formatage simple pour l'exemple
    }));

    // 4. Envoi de la réponse complète
    res.status(200).json({
      ...stats,
      roleDistribution,
      recentActivities
    });

  } catch (err) {
    console.error('Error fetching dashboard stats:', err);
    res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};

function getRoleColor(role) {
  const colors = {
    'ADMIN': 'bg-indigo-500',
    'MANAGER': 'bg-blue-500',
    'SUPERVISEUR': 'bg-orange-500',
    'AUDITEUR': 'bg-emerald-500'
  };
  return colors[role] || 'bg-slate-500';
}

module.exports = { getDashboardStats };