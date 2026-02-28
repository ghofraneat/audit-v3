// src/controllers/AuthController.js

const AuthService = require('../services/auth/AuthService');
const TwoFactorService = require('../services/auth/TwoFactorService');
const PasswordService = require('../services/auth/PasswordService');
const { User } = require('../models');
const logger = require('../utils/logger');

/**
 * AuthController - Contrôleur authentification
 * 
 * Endpoints:
 * - POST /auth/login - Connexion
 * - POST /auth/login/2fa - Connexion avec 2FA
 * - POST /auth/register - Inscription
 * - POST /auth/logout - Déconnexion
 * - POST /auth/refresh - Rafraîchir tokens
 * - GET /auth/me - Utilisateur courant
 */
class AuthController {
  /**
   * POST /auth/login
   * Connexion utilisateur (step 1)
   */
  async login(req, res, next) {
    try {
      const { email, password } = req.body;

      const result = await AuthService.login({ email, password });

      res.json(result);

    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /auth/login/2fa
   * Connexion avec code 2FA (step 2)
   */
  async login2FA(req, res, next) {
    try {
      const { userId, totpCode } = req.body;

      const result = await AuthService.loginWith2FA(userId, totpCode);

      res.json(result);

    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /auth/register
   * Inscription nouvel utilisateur
   */
  async register(req, res, next) {
    try {
      const { name, email, password, role } = req.body;

      const result = await AuthService.register(
        { name, email, password, role },
        { createdBy: req.user?.id || 'self-registration' }
      );

      res.status(201).json(result);

    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /auth/logout
   * Déconnexion utilisateur
   */
  async logout(req, res, next) {
    try {
      const userId = req.user.id;
      const accessToken = req.headers.authorization?.split(' ')[1];

      const result = await AuthService.logout(userId, accessToken);

      res.json(result);

    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /auth/refresh
   * Rafraîchir access token
   */
  async refreshToken(req, res, next) {
    try {
      const { refreshToken } = req.body;

      const result = await AuthService.refreshToken(refreshToken);

      res.json(result);

    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /auth/me
   * Récupérer utilisateur courant
   */
  async getCurrentUser(req, res, next) {
    try {
      const userId = req.user.id;

      const user = await AuthService.getUserById(userId);

      res.json({
        success: true,
        user
      });

    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /auth/change-password
   * Changer mot de passe (utilisateur connecté)
   */
  async changePassword(req, res, next) {
    try {
      const userId = req.user.id;
      const { currentPassword, newPassword } = req.body;

      const result = await AuthService.changePassword(
        userId,
        currentPassword,
        newPassword
      );

      res.json(result);

    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /auth/forgot-password
   * Demander reset mot de passe
   */
  async forgotPassword(req, res, next) {
    try {
      const { email } = req.body;

      const result = await PasswordService.forgotPassword(email);

      res.json(result);

    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /auth/reset-password
   * Réinitialiser mot de passe
   */
  async resetPassword(req, res, next) {
    try {
      const { token, newPassword } = req.body;

      const result = await PasswordService.resetPassword(token, newPassword);

      res.json(result);

    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /auth/reset-password/verify
   * Vérifier validité token reset
   */
  async verifyResetToken(req, res, next) {
    try {
      const { token } = req.query;

      const result = await PasswordService.verifyResetToken(token);

      res.json(result);

    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /auth/2fa/setup
   * Générer secret 2FA (étape 1)
   */
  async setup2FA(req, res, next) {
    try {
      const userId = req.user.id;
      const userEmail = req.user.email;

      const secretData = await TwoFactorService.generateSecret(userId, userEmail);

      // Stocker secret en BD (pas encore activé)
      await User.update(
        { two_factor_secret: secretData.secret },
        { where: { id: userId } }
      );

      res.json({
        success: true,
        qrCodeUrl: secretData.qrCodeUrl,
        backupCodes: secretData.backupCodes,
        message: 'Scannez le QR code avec votre app 2FA puis validez avec un code'
      });

    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /auth/2fa/enable
   * Activer 2FA (étape 2)
   */
  async enable2FA(req, res, next) {
    try {
      const userId = req.user.id;
      const { totpCode } = req.body;

      const result = await TwoFactorService.enable2FA(userId, totpCode);

      res.json(result);

    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /auth/2fa/disable
   * Désactiver 2FA
   */
  async disable2FA(req, res, next) {
    try {
      const userId = req.user.id;
      const { password } = req.body;

      const result = await TwoFactorService.disable2FA(userId, password);

      res.json(result);

    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /auth/2fa/status
   * Statut 2FA utilisateur
   */
  async get2FAStatus(req, res, next) {
    try {
      const userId = req.user.id;

      const status = await TwoFactorService.get2FAStatus(userId);

      res.json({
        success: true,
        ...status
      });

    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();