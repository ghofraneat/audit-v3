// src/services/auth/JwtService.js

const jwt = require('jsonwebtoken');
const logger = require('../../utils/logger');

/**
 * JwtService - Gestion tokens JWT
 * 
 * Génère et vérifie:
 * - Access tokens (courte durée: 15min)
 * - Refresh tokens (longue durée: 7 jours)
 */
class JwtService {
  constructor() {
    // Charger secrets depuis .env
    this.accessTokenSecret = process.env.JWT_SECRET || 'default-secret-CHANGE-ME';
    this.refreshTokenSecret = process.env.JWT_REFRESH_SECRET || 'default-refresh-secret-CHANGE-ME';
    
    // Durées d'expiration
    this.accessTokenExpiration = process.env.JWT_ACCESS_EXPIRATION || '15m';
    this.refreshTokenExpiration = process.env.JWT_REFRESH_EXPIRATION || '7d';

    // Vérifier que secrets sont configurés
    if (this.accessTokenSecret === 'default-secret-CHANGE-ME') {
      logger.warn('⚠️  JWT_SECRET non configuré. Utilisation valeur par défaut (DANGEREUX en production)');
    }
  }

  /**
   * Générer paire de tokens (access + refresh)
   * 
   * @param {Object} payload - { userId, email, role }
   * @returns {Promise<Object>} { access: '...', refresh: '...' }
   */
  async generateTokens(payload) {
    try {
      const { userId, email, role } = payload;

      // Payload access token
      const accessPayload = {
        userId,
        email,
        role,
        type: 'access'
      };

      // Payload refresh token (minimal)
      const refreshPayload = {
        userId,
        type: 'refresh'
      };

      // Générer tokens
      const accessToken = jwt.sign(
        accessPayload,
        this.accessTokenSecret,
        {
          expiresIn: this.accessTokenExpiration,
          issuer: 'audit-platform',
          audience: 'audit-platform-users'
        }
      );

      const refreshToken = jwt.sign(
        refreshPayload,
        this.refreshTokenSecret,
        {
          expiresIn: this.refreshTokenExpiration,
          issuer: 'audit-platform',
          audience: 'audit-platform-users'
        }
      );

      logger.debug(`Tokens générés pour utilisateur ${userId}`);

      return {
        access: accessToken,
        refresh: refreshToken,
        expiresIn: this.accessTokenExpiration
      };

    } catch (error) {
      logger.error('Erreur génération tokens:', error);
      throw new Error('Impossible de générer les tokens');
    }
  }

  /**
   * Vérifier et décoder access token
   * 
   * @param {string} token - Access token
   * @returns {Promise<Object>} Payload décodé
   * @throws {Error} Si token invalide ou expiré
   */
  async verifyAccessToken(token) {
    try {
      const decoded = jwt.verify(token, this.accessTokenSecret, {
        issuer: 'audit-platform',
        audience: 'audit-platform-users'
      });

      // Vérifier type
      if (decoded.type !== 'access') {
        throw new Error('Type de token invalide');
      }

      return decoded;

    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        logger.debug('Access token expiré');
        throw new Error('Token expiré');
      }

      if (error.name === 'JsonWebTokenError') {
        logger.warn('Access token invalide:', error.message);
        throw new Error('Token invalide');
      }

      logger.error('Erreur vérification access token:', error);
      throw error;
    }
  }

  /**
   * Vérifier et décoder refresh token
   * 
   * @param {string} token - Refresh token
   * @returns {Promise<Object>} Payload décodé
   * @throws {Error} Si token invalide ou expiré
   */
  async verifyRefreshToken(token) {
    try {
      const decoded = jwt.verify(token, this.refreshTokenSecret, {
        issuer: 'audit-platform',
        audience: 'audit-platform-users'
      });

      // Vérifier type
      if (decoded.type !== 'refresh') {
        throw new Error('Type de token invalide');
      }

      return decoded;

    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        logger.debug('Refresh token expiré');
        throw new Error('Refresh token expiré');
      }

      if (error.name === 'JsonWebTokenError') {
        logger.warn('Refresh token invalide:', error.message);
        throw new Error('Token invalide');
      }

      logger.error('Erreur vérification refresh token:', error);
      throw error;
    }
  }

  /**
   * Décoder token sans vérification (pour debug)
   * 
   * ⚠️ NE PAS utiliser pour authentification !
   * 
   * @param {string} token - JWT token
   * @returns {Object|null} Payload décodé ou null
   */
  decode(token) {
    try {
      return jwt.decode(token);
    } catch (error) {
      logger.error('Erreur décodage token:', error);
      return null;
    }
  }

  /**
   * Extraire token depuis header Authorization
   * 
   * @param {string} authHeader - Header "Authorization: Bearer xxx"
   * @returns {string|null} Token ou null
   */
  extractTokenFromHeader(authHeader) {
    if (!authHeader) {
      return null;
    }

    const parts = authHeader.split(' ');

    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      logger.warn('Format Authorization header invalide');
      return null;
    }

    return parts[1];
  }

  /**
   * Générer token temporaire (ex: reset password)
   * 
   * @param {Object} payload - Données à encoder
   * @param {string} expiresIn - Durée expiration (ex: '1h', '30m')
   * @returns {string} Token temporaire
   */
  generateTemporaryToken(payload, expiresIn = '1h') {
    try {
      return jwt.sign(
        { ...payload, type: 'temporary' },
        this.accessTokenSecret,
        {
          expiresIn,
          issuer: 'audit-platform'
        }
      );
    } catch (error) {
      logger.error('Erreur génération token temporaire:', error);
      throw new Error('Impossible de générer le token temporaire');
    }
  }

  /**
   * Vérifier token temporaire
   * 
   * @param {string} token - Token temporaire
   * @returns {Promise<Object>} Payload décodé
   */
  async verifyTemporaryToken(token) {
    try {
      const decoded = jwt.verify(token, this.accessTokenSecret, {
        issuer: 'audit-platform'
      });

      if (decoded.type !== 'temporary') {
        throw new Error('Type de token invalide');
      }

      return decoded;

    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Token temporaire expiré');
      }
      throw new Error('Token temporaire invalide');
    }
  }

  /**
   * Obtenir temps restant avant expiration (en secondes)
   * 
   * @param {string} token - JWT token
   * @returns {number|null} Secondes restantes ou null si invalide
   */
  getTimeToExpiration(token) {
    try {
      const decoded = this.decode(token);
      if (!decoded || !decoded.exp) {
        return null;
      }

      const now = Math.floor(Date.now() / 1000);
      const remaining = decoded.exp - now;

      return remaining > 0 ? remaining : 0;

    } catch (error) {
      logger.error('Erreur calcul temps expiration:', error);
      return null;
    }
  }

  /**
   * Vérifier si token va expirer bientôt
   * 
   * @param {string} token - JWT token
   * @param {number} thresholdSeconds - Seuil en secondes (défaut: 300 = 5min)
   * @returns {boolean} true si expiration imminente
   */
  isExpiringSoon(token, thresholdSeconds = 300) {
    const remaining = this.getTimeToExpiration(token);
    return remaining !== null && remaining < thresholdSeconds;
  }
}

module.exports = new JwtService();