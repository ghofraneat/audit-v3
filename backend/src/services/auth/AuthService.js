const db = require('../../models');
const User = db.user;
const JwtService = require('./JwtService');
const TwoFactorService = require('./TwoFactorService');
const logger = require('../../utils/logger');
const { UnauthorizedError, ValidationError, NotFoundError } = require('../../utils/errors');

class AuthService {

  async login({ email, password }) {
    const user = await User.findOne({ where: { email } });

    if (!user) throw new UnauthorizedError('Email ou mot de passe incorrect');
    if (!user.is_active) throw new UnauthorizedError('Compte désactivé');

    const valid = await user.comparePassword(password);
    if (!valid) throw new UnauthorizedError('Email ou mot de passe incorrect');

    if (user.two_factor_enabled) {
      return { success: true, requiresMFA: true, userId: user.id };
    }

    const tokens = await JwtService.generateTokens({
      userId: user.id,
      role: user.role
    });

    await user.update({ last_login_at: new Date() });

    const safeUser = user.toJSON();
    delete safeUser.password_hash;

    return { success: true, user: safeUser, tokens };
  }

  async register({ name, email, password, role = 'CLIENT' }) {
    const exists = await User.findOne({ where: { email } });
    if (exists) throw new ValidationError('Email déjà utilisé');

    const user = await User.create({
      name,
      email,
      password_hash: password,
      role
    });

    const safeUser = user.toJSON();
    delete safeUser.password_hash;

    return { success: true, user: safeUser };
  }

  async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findByPk(userId);
    if (!user) throw new NotFoundError('Utilisateur introuvable');

    const valid = await user.comparePassword(currentPassword);
    if (!valid) throw new UnauthorizedError('Mot de passe incorrect');

    await user.update({ password_hash: newPassword });

    return { success: true, message: 'Mot de passe changé' };
  }
}

module.exports = new AuthService();
