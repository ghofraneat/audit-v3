// ✅ dotenv DOIT être en tout premier, avant tous les autres imports
const dotenv = require('dotenv');
dotenv.config();

const express            = require('express');
const cors               = require('cors');
const path               = require('path');
const http               = require('http');
const { Server }         = require('socket.io');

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
// ✅ AJOUT : routes SSH et équipements
const sshRoutes              = require('./src/routes/ssh.routes');
const equipementsRoutes      = require('./src/routes/equipements.routes');

const app    = express();
const server = http.createServer(app);
const PORT   = process.env.PORT || 4000;

const allowedOrigins = [
  'http://localhost:5173',
  'https://localhost:5173',
  'http://127.0.0.1:5173',
  'https://127.0.0.1:5173',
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

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS bloqué pour : ${origin}`));
  },
  credentials: true,
}));

app.use(express.json());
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
// ✅ AJOUT : SSH (test connexion + sessions) + Équipements (PATCH ssh_host)
app.use('/api/ssh',                   sshRoutes);
app.use('/api/equipements',           equipementsRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// ── Gestion des erreurs globales ─────────────────────────────
app.use((err, req, res, next) => {
  console.error('❌ Erreur globale:', err.message);
  res.status(500).json({ message: err.message || 'Erreur interne.' });
});

// ── Démarrage ────────────────────────────────────────────────
const start = async () => {
  try {
    await sequelize.authenticate();
    console.log('🐘 PostgreSQL connecté via Sequelize');
    await sequelize.sync({ alter: true });
    console.log('✅ Tables synchronisées');
    server.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
  } catch (err) {
    console.error('❌ Impossible de connecter PostgreSQL :', err);
    process.exit(1);
  }
};

start();