// src/routes/index.js

const express = require('express');
const router = express.Router();

// Import all route modules
const authRoutes            = require('./auth.routes');
const userRoutes            = require('./user.routes');
const auditExecutionRoutes  = require('./audit_execution.routes');
const chatbotRoutes         = require('./chatbot.routes'); // ✅ AJOUTÉ

// router.use('/zones', zoneRoutes);
// router.use('/production-lines', productionLineRoutes);
// router.use('/test-benches', testBenchRoutes);
// router.use('/templates', templateRoutes);
// router.use('/audits', auditRoutes);
// router.use('/alerts', alertRoutes);
// router.use('/reports', reportRoutes);
// router.use('/dashboard', dashboardRoutes);

// Health check endpoint (non authentifié)
router.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: process.env.npm_package_version || '1.0.0'
  });
});

// API info endpoint
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Audit Platform API',
    version: '1.0.0',
    documentation: '/api-docs',
    endpoints: {
      health:    '/api/health',
      auth:      '/api/auth',
      users:     '/api/users',
      chatbot:   '/api/chatbot',
    }
  });
});

// Mount route modules
router.use('/auth',            authRoutes);
router.use('/users',           userRoutes);
router.use('/audit-execution', auditExecutionRoutes);
router.use('/chatbot',         chatbotRoutes); // ✅ AJOUTÉ

// 404 handler — doit rester en DERNIER
router.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route API non trouvée',
    path: req.originalUrl,
    method: req.method,
  });
});

module.exports = router;