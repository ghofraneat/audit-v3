// ✅ dotenv DOIT être en tout premier
const dotenv = require('dotenv');
dotenv.config();

const express            = require('express');
const cors               = require('cors');
const path               = require('path');
const http               = require('http');
const { Server }         = require('socket.io');
const cron               = require('node-cron');

const sequelize              = require('./src/config/database');
const authRoutes             = require('./src/routes/auth.routes');
const registrationRoutes     = require('./src/routes/registration.routes');
const usersRoutes            = require('./src/routes/users.routes');
const dashboardRoutes        = require('./src/routes/dashboard.routes');
const rapportsRoutes         = require('./src/routes/Rapports.routes');
const actionsRoutes          = require('./src/routes/Actions.routes');
const notificationsRoutes    = require('./src/routes/notifications.routes');
const missionsRoutes         = require('./src/routes/missions.routes');
const auditRoutes            = require('./src/routes/audit.routes');
const planificationRoutes    = require('./src/routes/planification.routes');
const uploadRoutes           = require('./src/routes/upload.routes');
const trackerRoutes          = require('./src/routes/tracker.routes');
const cartographieRoutes     = require('./src/routes/cartographie.routes');
const auditExecutionRoutes   = require('./src/routes/audit_execution.routes');
const equipesRoutes          = require('./src/routes/equipes.routes');
const commentairesRoutes     = require('./src/routes/commentaires.routes');
const aiRoutes               = require('./src/routes/ai.routes');
const chatbotRoutes          = require('./src/routes/chatbot.routes');
const sshRoutes              = require('./src/routes/ssh.routes');
const equipementsRoutes      = require('./src/routes/equipements.routes');
const politiquesRoutes       = require('./src/routes/politiques.routes');

const app    = express();
const server = http.createServer(app);
const PORT   = process.env.PORT || 4000;

const allowedOrigins = [
  'http://localhost:5173',
  'https://localhost:5173',
  'http://127.0.0.1:5173',
  'https://127.0.0.1:5173',
  'http://192.168.1.28:8081',
  'http://192.168.1.28:19000',
  'http://192.168.1.28:19006',
  ...(process.env.CORS_ORIGIN || '').split(',').map(o => o.trim()).filter(Boolean),
];

// ── Socket.io ────────────────────────────────────────────────
const io = new Server(server, {
  cors: { origin: allowedOrigins, credentials: true },
});

const userSockets = new Map();

io.on('connection', (socket) => {
  console.log(`🔌 Socket connecté: ${socket.id}`);

  socket.on('register', (userId) => {
    const uid = parseInt(userId);
    if (!userSockets.has(uid)) userSockets.set(uid, new Set());
    userSockets.get(uid).add(socket.id);
    socket.join(`user:${uid}`);
    console.log(`👤 User ${uid} enregistré sur socket ${socket.id}`);
  });

  socket.on('disconnect', () => {
    for (const [uid, sids] of userSockets.entries()) {
      sids.delete(socket.id);
      if (sids.size === 0) userSockets.delete(uid);
    }
    console.log(`🔌 Socket déconnecté: ${socket.id}`);
  });
});

app.set('io', io);
app.set('userSockets', userSockets);
app.set('emitToUser', (userId, event, data) => {
  io.to(`user:${userId}`).emit(event, data);
});

// ── CORS ─────────────────────────────────────────────────────
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS bloqué pour : ${origin}`));
  },
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// ── Routes ───────────────────────────────────────────────────
app.use('/api/auth',                  authRoutes);
app.use('/api/registration-requests', registrationRoutes);
app.use('/api/users',                 usersRoutes);
app.use('/api/dashboard',             dashboardRoutes);
app.use('/api/rapports',              rapportsRoutes);
app.use('/api/actions',               actionsRoutes);
app.use('/api/notifications',         notificationsRoutes);
app.use('/api/missions',              missionsRoutes);
app.use('/api/audit',                 auditRoutes);
app.use('/api/audit-execution',       auditExecutionRoutes);
app.use('/api/planification',         planificationRoutes);
app.use('/api/upload',                uploadRoutes);
app.use('/api/tracker',               trackerRoutes);
app.use('/api/cartographie',          cartographieRoutes);
app.use('/api/equipes',               equipesRoutes);
app.use('/api/commentaires',          commentairesRoutes);
app.use('/api/ai',                    aiRoutes);
app.use('/api/chatbot',               chatbotRoutes);
app.use('/api/ssh',                   sshRoutes);
app.use('/api/equipements',           equipementsRoutes);
app.use('/api/politiques',            politiquesRoutes);

// ── Health check ─────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({
  status: 'ok',
  timestamp: new Date().toISOString(),
  version: '1.0.0',
}));

// ── Gestion des erreurs globales ─────────────────────────────
app.use((err, req, res, next) => {
  console.error('❌ Erreur globale:', err.message);
  res.status(500).json({ message: err.message || 'Erreur interne.' });
});

// ── Fonction scheduler ────────────────────────────────────────
async function runScheduledPolicies(Politique, PolitiqueResult, runPolicy) {
  console.log('🔄 Scheduler: exécution automatique des politiques...');
  try {
    const politiques = await Politique.findAll({ where: { is_active: true } });
    let failCount = 0;

    for (const p of politiques) {
      try {
        const result = await runPolicy(p);
        await PolitiqueResult.create({
          politique_id: p.id,
          status:       result.status,
          actual_value: result.actual_value,
          output:       result.output,
        });

        // ✅ Émettre alerte socket si FAIL
        if (result.status === 'FAIL') {
          failCount++;
          io.emit('politique:alert', {
            id:          p.id,
            name:        p.name,
            status:      result.status,
            value:       result.actual_value,
            severity:    p.severity,
            suggestions: result.reco || [],
            timestamp:   new Date().toISOString(),
          });
          console.log(`🚨 ALERTE: ${p.name} → ${result.actual_value}`);
        }

        // ✅ Émettre refresh pour tous les clients
        io.emit('politique:refresh', {
          policyId: p.id,
          status:   result.status,
          value:    result.actual_value,
        });

      } catch (e) {
        console.error(`❌ Erreur politique "${p.name}":`, e.message);
      }
    }

    // ✅ Émettre signal de fin pour déclencher reload frontend
    io.emit('politique:done', {
      timestamp: new Date().toISOString(),
      failCount,
    });

    console.log(`✅ Scheduler: done (${failCount} alertes)`);
  } catch (e) {
    console.error('❌ Scheduler erreur:', e.message);
  }
}

// ── Démarrage ────────────────────────────────────────────────
const start = async () => {
  try {
    await sequelize.authenticate();
    console.log('🐘 PostgreSQL connecté via Sequelize');

    await sequelize.sync({ alter: true });
    console.log('✅ Tables synchronisées');

    // ✅ Initialiser les politiques par défaut
    try {
      const { initPolitiques } = require('./src/controllers/politiques.controller');
      await initPolitiques();
    } catch (e) {
      console.warn('⚠️ Politiques non initialisées:', e.message);
    }

    // ✅ Scheduler automatique toutes les 2 minutes (demo) / 6h (production)
    try {
      const { runPolicy }                  = require('./src/services/policyEngine.service');
      const { Politique, PolitiqueResult } = require('./src/models/politique.model');

      // ⏰ Toutes les 2 minutes pour la demo
      cron.schedule('*/2 * * * *', () => runScheduledPolicies(Politique, PolitiqueResult, runPolicy));

      console.log('⏰ Scheduler politiques actif (toutes les 2 min)');
    } catch (e) {
      console.warn('⚠️ Scheduler non démarré:', e.message);
    }

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });

  } catch (err) {
    console.error('❌ Impossible de connecter PostgreSQL :', err);
    process.exit(1);
  }
};

start();