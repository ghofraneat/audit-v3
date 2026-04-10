// src/utils/jwt.js
// Génération et vérification des tokens JWT

const jwt = require('jsonwebtoken');

/**
 * Génère un Access Token (courte durée : 15min)
 * Payload : { id, role }
 */
function generateAccessToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
}

/**
 * Génère un Refresh Token (longue durée : 7j)
 * Stocké en base dans la table refresh_tokens
 */
function generateRefreshToken(user) {
  return jwt.sign(
    { id: user.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );
}

/**
 * Vérifie et décode un Access Token
 * Retourne le payload ou lance une erreur
 */
function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

/**
 * Vérifie et décode un Refresh Token
 */
function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
