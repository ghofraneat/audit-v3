// src/config/websocket.js
const socketIO = require('socket.io');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const logger = require('../utils/logger');

const initializeWebSocket = (server) => {
  const io = socketIO(server, {
    cors: {
      origin: process.env.CORS_ORIGIN?.split(',') || '*',
      credentials: true
    },
    path: '/ws'
  });

  // Middleware authentification WebSocket
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        throw new Error('Token manquant');
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findByPk(decoded.userId);

      if (!user || !user.is_active) {
        throw new Error('Utilisateur invalide');
      }

      socket.userId = user.id;
      socket.userRole = user.role;
      next();
    } catch (error) {
      logger.error('WebSocket auth error:', error);
      next(new Error('Authentification WebSocket échouée'));
    }
  });

  io.on('connection', (socket) => {
    logger.info(`WebSocket connecté: user ${socket.userId}`);

    // Rejoindre room personnel
    socket.join(`user:${socket.userId}`);

    // Événements
    socket.on('subscribe:audit', (auditId) => {
      socket.join(`audit:${auditId}`);
      logger.debug(`User ${socket.userId} subscribed to audit ${auditId}`);
    });

    socket.on('unsubscribe:audit', (auditId) => {
      socket.leave(`audit:${auditId}`);
    });

    socket.on('disconnect', () => {
      logger.info(`WebSocket déconnecté: user ${socket.userId}`);
    });
  });

  return io;
};

module.exports = { initializeWebSocket };