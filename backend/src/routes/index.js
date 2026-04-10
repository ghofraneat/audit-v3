// src/routes/index.js

const express = require('express');
const router = express.Router();

// Import all route modules
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const auditExecutionRoutes = require('./audit_execution.routes'); // ✅ AJOUTÉ
// const zoneRoutes = require('./zone.routes');
// const productionLineRoutes = require('./production-line.routes');
// const testBenchRoutes = require('./test-bench.routes');
// const templateRoutes = require('./template.routes');
// const auditRoutes = require('./audit.routes');
// const alertRoutes = require('./alert.routes');
// const reportRoutes = require('./report.routes');
 const chatbotRoutes = require('./chatbot.routes');
// const dashboardRoutes = require('./dashboard.routes');

/**
 * API Routes Aggregator
 * 
 * Structure:
 * /api/auth/*
 * /api/users/*
 * /api/zones/*
 * /api/production-lines/*
 * /api/test-benches/*
 * /api/templates/*
 * /api/audits/*
 * /api/alerts/*
 * /api/reports/*
 * /api/chatbot/*
 * /api/dashboard/*
 */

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
      health: '/api/health',
      auth: '/api/auth',
      users: '/api/users',
      zones: '/api/zones',
      productionLines: '/api/production-lines',
      testBenches: '/api/test-benches',
      templates: '/api/templates',
      audits: '/api/audits',
      alerts: '/api/alerts',
      reports: '/api/reports',
      chatbot: '/api/chatbot',
      dashboard: '/api/dashboard'
    }
  });
});

// Mount route modules
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/audit-execution', auditExecutionRoutes); // ✅ AJOUTÉ
// router.use('/zones', zoneRoutes);
// router.use('/production-lines', productionLineRoutes);
// router.use('/test-benches', testBenchRoutes);
// router.use('/templates', templateRoutes);
// router.use('/audits', auditRoutes);
// router.use('/alerts', alertRoutes);
// router.use('/reports', reportRoutes);
 router.use('/chatbot', chatbotRoutes);
// router.use('/dashboard', dashboardRoutes);

// ❌ NE PAS UTILISER CETTE SYNTAXE (cause l'erreur PathError)
// router.use('*', (req, res) => { ... });

// ✅ UTILISER CETTE SYNTAXE À LA PLACE:
// 404 handler pour routes API non trouvées
// Cette route doit être la DERNIÈRE dans le fichier
router.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route API non trouvée',
    path: req.originalUrl,
    method: req.method
  });
});

module.exports = router;