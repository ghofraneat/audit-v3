// src/middleware/auth.middleware.js
// Middleware JWT + RoleGuard

const { verifyAccessToken } = require('../utils/jwt');
const sequelize = require('../config/database');

/**
 * authMiddleware
 * ──────────────
 * Vérifie le JWT dans le header Authorization: Bearer <token>
 * Injecte req.user = { id, role } si valide
 * Retourne 401 si absent ou invalide
 */
async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token manquant', code: 401 });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    // Vérifie que l'utilisateur existe toujours et est actif
    const [users] = await sequelize.query(
  'SELECT id, name, email, role, is_active FROM users WHERE id = :id',
  { replacements: { id: decoded.id } }
);
const user = users[0];

    if (!user) {
      return res.status(401).json({ error: 'Utilisateur introuvable', code: 401 });
    }

    if (!user.is_active) {
      return res.status(401).json({ error: 'Compte désactivé', code: 401 });
    }

    // Injecte l'utilisateur dans la requête
    req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    next();

  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expiré', code: 'TOKEN_EXPIRED' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Token invalide', code: 401 });
    }
    next(err);
  }
}

/**
 * roleGuard(roles[])
 * ──────────────────
 * Vérifie que req.user.role est dans la liste autorisée
 * Doit être utilisé APRÈS authMiddleware
 *
 * Exemple :
 *   router.get('/users', authMiddleware, roleGuard(['ADMIN']), usersController.list)
 */
function roleGuard(allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Non authentifié', code: 401 });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Accès refusé. Rôle requis : ${allowedRoles.join(' ou ')}`,
        code: 403
      });
    }

    next();
  };
}

module.exports = { authMiddleware, roleGuard };
