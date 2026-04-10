// src/services/auth/TwoFactorService.js

const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { User } = require('../../models');
const logger = require('../../utils/logger');
const { NotFoundError, ValidationError } = require('../../utils/errors');

/**
 * TwoFactorService - Gestion authentification à deux facteurs (2FA)
 * 
 * Utilise TOTP (Time-based One-Time Password) via speakeasy
 * Compatible avec: Google Authenticator, Authy, Microsoft Authenticator
 */
class TwoFactorService {
  constructor() {
    this.appName = process.env.TWO_FACTOR_APP_NAME || 'Audit Platform';
    this.window = 1; // Tolérance ±30s pour décalage horaire
  }

  /**
   * Générer secret 2FA pour un utilisateur
   * 
   * @param {number} userId - ID utilisateur
   * @param {string} userEmail - Email utilisateur (pour QR code)
   * @returns {Promise<Object>} { secret, qrCodeUrl, backupCodes }
   */
  async generateSecret(userId, userEmail) {
    try {
      // 1. Générer secret TOTP
      const secret = speakeasy.generateSecret({
        name: `${this.appName} (${userEmail})`,
        issuer: this.appName,
        length: 32
      });

      // 2. Générer QR code (URL data)
      const qrCodeDataUrl = await QRCode.toDataURL(secret.otpauth_url);

      // 3. Générer codes de backup (8 codes de 8 caractères)
      const backupCodes = this.generateBackupCodes(8);

      logger.info(`Secret 2FA généré pour utilisateur ${userId}`);

      return {
        secret: secret.base32, // À stocker en BD (chiffré)
        qrCodeUrl: qrCodeDataUrl, // À afficher à l'utilisateur
        backupCodes, // À afficher UNE FOIS puis stocker hashés
        otpauthUrl: secret.otpauth_url // URL complète si besoin
      };

    } catch (error) {
      logger.error('Erreur génération secret 2FA:', error);
      throw new Error('Impossible de générer le secret 2FA');
    }
  }

  /**
   * Activer 2FA pour un utilisateur
   * 
   * @param {number} userId - ID utilisateur
   * @param {string} totpCode - Code 6 chiffres pour vérification
   * @returns {Promise<Object>} { success, backupCodes }
   */
  async enable2FA(userId, totpCode) {
    try {
      // 1. Récupérer utilisateur
      const user = await User.findByPk(userId);
      if (!user) {
        throw new NotFoundError('Utilisateur non trouvé');
      }

      // 2. Vérifier si 2FA déjà activé
      if (user.two_factor_enabled) {
        throw new ValidationError('2FA déjà activé pour cet utilisateur');
      }

      // 3. Vérifier si secret existe
      if (!user.two_factor_secret) {
        throw new ValidationError('Aucun secret 2FA généré. Appelez generateSecret() d\'abord.');
      }

      // 4. Vérifier code TOTP
      const isValid = this.verifyTOTP(user.two_factor_secret, totpCode);
      if (!isValid) {
        logger.warn(`Code 2FA invalide lors activation pour utilisateur ${userId}`);
        throw new ValidationError('Code 2FA incorrect. Réessayez.');
      }

      // 5. Activer 2FA
      await user.update({ two_factor_enabled: true });

      // 6. Générer codes de backup
      const backupCodes = this.generateBackupCodes(8);

      logger.info(`2FA activé pour utilisateur ${userId}`);

      return {
        success: true,
        message: '2FA activé avec succès',
        backupCodes // À afficher UNE FOIS et demander à l'utilisateur de sauvegarder
      };

    } catch (error) {
      logger.error('Erreur activation 2FA:', error);
      throw error;
    }
  }

  /**
   * Désactiver 2FA pour un utilisateur
   * 
   * @param {number} userId - ID utilisateur
   * @param {string} password - Mot de passe pour confirmation
   * @returns {Promise<Object>}
   */
  async disable2FA(userId, password) {
    try {
      // 1. Récupérer utilisateur
      const user = await User.findByPk(userId);
      if (!user) {
        throw new NotFoundError('Utilisateur non trouvé');
      }

      // 2. Vérifier mot de passe
      const isPasswordValid = await user.comparePassword(password);
      if (!isPasswordValid) {
        throw new ValidationError('Mot de passe incorrect');
      }

      // 3. Désactiver 2FA
      await user.update({
        two_factor_enabled: false,
        two_factor_secret: null
      });

      logger.info(`2FA désactivé pour utilisateur ${userId}`);

      return {
        success: true,
        message: '2FA désactivé avec succès'
      };

    } catch (error) {
      logger.error('Erreur désactivation 2FA:', error);
      throw error;
    }
  }

  /**
   * Vérifier code TOTP
   * 
   * @param {string} secret - Secret base32
   * @param {string} token - Code 6 chiffres
   * @returns {boolean} true si valide
   */
  verifyTOTP(secret, token) {
    try {
      return speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token,
        window: this.window // Tolérance ±30s
      });
    } catch (error) {
      logger.error('Erreur vérification TOTP:', error);
      return false;
    }
  }

  /**
   * Générer code TOTP actuel (pour tests)
   * 
   * ⚠️ Utiliser uniquement en développement/tests
   * 
   * @param {string} secret - Secret base32
   * @returns {string} Code 6 chiffres
   */
  generateTOTP(secret) {
    try {
      return speakeasy.totp({
        secret,
        encoding: 'base32'
      });
    } catch (error) {
      logger.error('Erreur génération TOTP:', error);
      return null;
    }
  }

  /**
   * Générer codes de backup
   * 
   * Codes de secours si perte accès app 2FA
   * 
   * @param {number} count - Nombre de codes (défaut: 8)
   * @returns {Array<string>} Codes de 8 caractères
   */
  generateBackupCodes(count = 8) {
    const codes = [];
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

    for (let i = 0; i < count; i++) {
      let code = '';
      for (let j = 0; j < 8; j++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      // Format: XXXX-XXXX
      const formatted = `${code.substring(0, 4)}-${code.substring(4, 8)}`;
      codes.push(formatted);
    }

    return codes;
  }

  /**
   * Vérifier code de backup
   * 
   * Note: En production, stocker codes hashés (bcrypt) en BD
   * et marquer comme utilisé après vérification
   * 
   * @param {number} userId - ID utilisateur
   * @param {string} backupCode - Code backup (format: XXXX-XXXX)
   * @returns {Promise<boolean>}
   */
  async verifyBackupCode(userId, backupCode) {
    try {
      // TODO: Implémenter vérification avec BD
      // 1. Récupérer codes backup hashés depuis BD
      // 2. Comparer avec bcrypt
      // 3. Si match, marquer code comme utilisé
      // 4. Retourner true/false

      logger.warn('verifyBackupCode pas encore implémenté - TODO');
      return false;

    } catch (error) {
      logger.error('Erreur vérification code backup:', error);
      return false;
    }
  }

  /**
   * Obtenir statut 2FA d'un utilisateur
   * 
   * @param {number} userId - ID utilisateur
   * @returns {Promise<Object>} { enabled, hasSecret }
   */
  async get2FAStatus(userId) {
    try {
      const user = await User.findByPk(userId, {
        attributes: ['id', 'two_factor_enabled', 'two_factor_secret']
      });

      if (!user) {
        throw new NotFoundError('Utilisateur non trouvé');
      }

      return {
        enabled: user.two_factor_enabled,
        hasSecret: !!user.two_factor_secret
      };

    } catch (error) {
      logger.error('Erreur récupération statut 2FA:', error);
      throw error;
    }
  }

  /**
   * Régénérer secret 2FA (si perdu accès)
   * 
   * @param {number} userId - ID utilisateur
   * @param {string} password - Mot de passe pour confirmation
   * @returns {Promise<Object>} Nouveau secret + QR code
   */
  async regenerateSecret(userId, password) {
    try {
      // 1. Récupérer utilisateur
      const user = await User.findByPk(userId);
      if (!user) {
        throw new NotFoundError('Utilisateur non trouvé');
      }

      // 2. Vérifier mot de passe
      const isPasswordValid = await user.comparePassword(password);
      if (!isPasswordValid) {
        throw new ValidationError('Mot de passe incorrect');
      }

      // 3. Désactiver ancien 2FA
      await user.update({
        two_factor_enabled: false,
        two_factor_secret: null
      });

      // 4. Générer nouveau secret
      const secretData = await this.generateSecret(userId, user.email);

      // 5. Stocker nouveau secret
      await user.update({
        two_factor_secret: secretData.secret
      });

      logger.info(`Secret 2FA régénéré pour utilisateur ${userId}`);

      return {
        success: true,
        ...secretData,
        message: 'Nouveau secret généré. Scannez le QR code et activez 2FA.'
      };

    } catch (error) {
      logger.error('Erreur régénération secret 2FA:', error);
      throw error;
    }
  }
}

module.exports = new TwoFactorService();