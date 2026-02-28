// src/services/auth/PasswordService.js

const crypto = require('crypto');
const { User } = require('../../models');
const JwtService = require('./JwtService');
const EmailService = require('../notification/EmailService');
const logger = require('../../utils/logger');
const { NotFoundError, ValidationError, UnauthorizedError } = require('../../utils/errors');

/**
 * PasswordService - Gestion réinitialisation mot de passe
 * 
 * Flow:
 * 1. Utilisateur demande reset (forgotPassword)
 * 2. Email envoyé avec token temporaire
 * 3. Utilisateur clique lien et reset mot de passe (resetPassword)
 */
class PasswordService {
  constructor() {
    this.resetTokenExpiration = '1h'; // Durée validité lien reset
    this.frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  }

  /**
   * Demande de réinitialisation mot de passe (étape 1)
   * 
   * Envoie email avec lien reset
   * 
   * @param {string} email - Email utilisateur
   * @returns {Promise<Object>}
   */
  async forgotPassword(email) {
    try {
      // 1. Trouver utilisateur
      const user = await User.findOne({
        where: { email },
        attributes: ['id', 'name', 'email', 'is_active']
      });

      // Note: On renvoie toujours succès (sécurité - ne pas révéler si email existe)
      if (!user) {
        logger.info(`Demande reset password pour email inexistant: ${email}`);
        return {
          success: true,
          message: 'Si cet email existe, un lien de réinitialisation a été envoyé.'
        };
      }

      // 2. Vérifier compte actif
      if (!user.is_active) {
        logger.warn(`Demande reset pour compte inactif: ${email}`);
        return {
          success: true,
          message: 'Si cet email existe, un lien de réinitialisation a été envoyé.'
        };
      }

      // 3. Générer token temporaire
      const resetToken = JwtService.generateTemporaryToken(
        {
          userId: user.id,
          email: user.email,
          purpose: 'password-reset'
        },
        this.resetTokenExpiration
      );

      // 4. Générer lien reset
      const resetLink = `${this.frontendUrl}/auth/reset-password?token=${resetToken}`;

      // 5. Envoyer email
      await EmailService.sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetLink,
        expirationMinutes: 60 // 1h
      });

      logger.info(`Email reset password envoyé à utilisateur ${user.id} (${email})`);

      return {
        success: true,
        message: 'Si cet email existe, un lien de réinitialisation a été envoyé.',
        // En dev/test uniquement:
        ...(process.env.NODE_ENV === 'development' && {
          _devToken: resetToken,
          _devLink: resetLink
        })
      };

    } catch (error) {
      logger.error('Erreur demande reset password:', error);
      
      // Ne pas révéler erreur à l'utilisateur
      return {
        success: true,
        message: 'Si cet email existe, un lien de réinitialisation a été envoyé.'
      };
    }
  }

  /**
   * Réinitialiser mot de passe (étape 2)
   * 
   * @param {string} resetToken - Token depuis email
   * @param {string} newPassword - Nouveau mot de passe
   * @returns {Promise<Object>}
   */
  async resetPassword(resetToken, newPassword) {
    try {
      // 1. Vérifier token
      let decoded;
      try {
        decoded = await JwtService.verifyTemporaryToken(resetToken);
      } catch (error) {
        throw new UnauthorizedError('Lien de réinitialisation invalide ou expiré');
      }

      // 2. Vérifier purpose
      if (decoded.purpose !== 'password-reset') {
        throw new UnauthorizedError('Token invalide');
      }

      // 3. Récupérer utilisateur
      const user = await User.findByPk(decoded.userId);
      if (!user || !user.is_active) {
        throw new NotFoundError('Utilisateur non trouvé ou inactif');
      }

      // 4. Valider nouveau mot de passe
      this.validatePasswordStrength(newPassword);

      // 5. Mettre à jour mot de passe (hook beforeUpdate va hasher)
      await user.update({ password_hash: newPassword });

      logger.info(`Mot de passe réinitialisé pour utilisateur ${user.id}`);

      // 6. Envoyer email confirmation
      await EmailService.sendPasswordChangedEmail({
        to: user.email,
        name: user.name
      });

      return {
        success: true,
        message: 'Mot de passe réinitialisé avec succès'
      };

    } catch (error) {
      logger.error('Erreur reset password:', error);
      throw error;
    }
  }

  /**
   * Vérifier validité token reset (avant afficher formulaire)
   * 
   * @param {string} resetToken - Token à vérifier
   * @returns {Promise<Object>} { valid, email }
   */
  async verifyResetToken(resetToken) {
    try {
      // Vérifier token
      const decoded = await JwtService.verifyTemporaryToken(resetToken);

      if (decoded.purpose !== 'password-reset') {
        throw new Error('Token invalide');
      }

      // Vérifier utilisateur existe
      const user = await User.findByPk(decoded.userId, {
        attributes: ['id', 'email', 'is_active']
      });

      if (!user || !user.is_active) {
        throw new Error('Utilisateur invalide');
      }

      return {
        valid: true,
        email: user.email // Pour afficher dans formulaire
      };

    } catch (error) {
      logger.error('Token reset invalide:', error);
      return {
        valid: false,
        message: 'Lien invalide ou expiré'
      };
    }
  }

  /**
   * Changer mot de passe (utilisateur connecté connaît mot de passe actuel)
   * 
   * Note: Méthode également disponible dans AuthService
   * 
   * @param {number} userId - ID utilisateur
   * @param {string} currentPassword - Mot de passe actuel
   * @param {string} newPassword - Nouveau mot de passe
   * @returns {Promise<Object>}
   */
  async changePassword(userId, currentPassword, newPassword) {
    try {
      // 1. Récupérer utilisateur
      const user = await User.findByPk(userId);
      if (!user) {
        throw new NotFoundError('Utilisateur non trouvé');
      }

      // 2. Vérifier mot de passe actuel
      const isValid = await user.comparePassword(currentPassword);
      if (!isValid) {
        throw new UnauthorizedError('Mot de passe actuel incorrect');
      }

      // 3. Vérifier que nouveau ≠ ancien
      const isSameAsOld = await user.comparePassword(newPassword);
      if (isSameAsOld) {
        throw new ValidationError('Le nouveau mot de passe doit être différent de l\'ancien');
      }

      // 4. Valider force nouveau mot de passe
      this.validatePasswordStrength(newPassword);

      // 5. Mettre à jour
      await user.update({ password_hash: newPassword });

      logger.info(`Mot de passe changé pour utilisateur ${userId}`);

      // 6. Envoyer email notification
      await EmailService.sendPasswordChangedEmail({
        to: user.email,
        name: user.name
      });

      return {
        success: true,
        message: 'Mot de passe modifié avec succès'
      };

    } catch (error) {
      logger.error('Erreur changement mot de passe:', error);
      throw error;
    }
  }

  /**
   * Définir mot de passe initial (nouveau compte)
   * 
   * @param {number} userId - ID utilisateur
   * @param {string} password - Mot de passe initial
   * @param {string} token - Token d'activation (optionnel)
   * @returns {Promise<Object>}
   */
  async setInitialPassword(userId, password, token = null) {
    try {
      // 1. Si token fourni, vérifier
      if (token) {
        const decoded = await JwtService.verifyTemporaryToken(token);
        if (decoded.userId !== userId || decoded.purpose !== 'set-password') {
          throw new UnauthorizedError('Token invalide');
        }
      }

      // 2. Récupérer utilisateur
      const user = await User.findByPk(userId);
      if (!user) {
        throw new NotFoundError('Utilisateur non trouvé');
      }

      // 3. Valider mot de passe
      this.validatePasswordStrength(password);

      // 4. Définir mot de passe
      await user.update({
        password_hash: password,
        is_active: true
      });

      logger.info(`Mot de passe initial défini pour utilisateur ${userId}`);

      return {
        success: true,
        message: 'Mot de passe défini avec succès'
      };

    } catch (error) {
      logger.error('Erreur définition mot de passe initial:', error);
      throw error;
    }
  }

  /**
   * Valider force du mot de passe
   * 
   * Règles:
   * - Minimum 8 caractères
   * - Au moins 1 majuscule
   * - Au moins 1 minuscule
   * - Au moins 1 chiffre
   * - Au moins 1 caractère spécial
   * 
   * @param {string} password - Mot de passe à valider
   * @throws {ValidationError} Si mot de passe faible
   */
  validatePasswordStrength(password) {
    if (!password || password.length < 8) {
      throw new ValidationError('Le mot de passe doit contenir au moins 8 caractères');
    }

    if (!/[A-Z]/.test(password)) {
      throw new ValidationError('Le mot de passe doit contenir au moins une majuscule');
    }

    if (!/[a-z]/.test(password)) {
      throw new ValidationError('Le mot de passe doit contenir au moins une minuscule');
    }

    if (!/[0-9]/.test(password)) {
      throw new ValidationError('Le mot de passe doit contenir au moins un chiffre');
    }

    if (!/[@$!%*?&#]/.test(password)) {
      throw new ValidationError('Le mot de passe doit contenir au moins un caractère spécial (@$!%*?&#)');
    }

    // Vérifier mots de passe communs (liste basique)
    const commonPasswords = [
      'password', 'password123', '12345678', 'qwerty', 
      'admin', 'admin123', 'welcome', 'letmein'
    ];

    if (commonPasswords.includes(password.toLowerCase())) {
      throw new ValidationError('Ce mot de passe est trop commun');
    }
  }

  /**
   * Générer mot de passe aléatoire fort
   * 
   * Utile pour création comptes par admin
   * 
   * @param {number} length - Longueur (défaut: 12)
   * @returns {string} Mot de passe généré
   */
  generateRandomPassword(length = 12) {
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const symbols = '@$!%*?&#';
    const allChars = uppercase + lowercase + numbers + symbols;

    let password = '';

    // Garantir au moins 1 de chaque type
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    password += symbols[Math.floor(Math.random() * symbols.length)];

    // Compléter avec caractères aléatoires
    for (let i = password.length; i < length; i++) {
      password += allChars[Math.floor(Math.random() * allChars.length)];
    }

    // Mélanger
    password = password.split('').sort(() => Math.random() - 0.5).join('');

    return password;
  }

  /**
   * Vérifier si mot de passe a été compromis (optionnel)
   * 
   * Utilise API haveibeenpwned.com (via hash SHA-1)
   * 
   * @param {string} password - Mot de passe à vérifier
   * @returns {Promise<boolean>} true si compromis
   */
  async isPasswordCompromised(password) {
    try {
      // Hasher password en SHA-1
      const hash = crypto.createHash('sha1').update(password).digest('hex').toUpperCase();
      const prefix = hash.substring(0, 5);
      const suffix = hash.substring(5);

      // Appeler API haveibeenpwned (k-Anonymity model)
      const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`);
      const text = await response.text();

      // Chercher suffix dans résultats
      const lines = text.split('\n');
      for (const line of lines) {
        const [hashSuffix, count] = line.split(':');
        if (hashSuffix === suffix) {
          logger.warn(`Mot de passe trouvé dans ${count.trim()} fuites`);
          return true;
        }
      }

      return false;

    } catch (error) {
      logger.error('Erreur vérification mot de passe compromis:', error);
      // En cas d'erreur API, on autorise (ne pas bloquer utilisateur)
      return false;
    }
  }
}

module.exports = new PasswordService();