const express            = require('express');
const cors               = require('cors');
const dotenv             = require('dotenv');
const path               = require('path');
const sequelize          = require('./src/config/database');
const authRoutes         = require('./src/routes/auth.routes');
const registrationRoutes = require('./src/routes/registration.routes');
const usersRoutes        = require('./src/routes/users.routes');
const dashboardRoutes    = require('./src/routes/dashboard.routes');
const rapportsRoutes     = require('./src/routes/Rapports.routes');
const actionsRoutes      = require('./src/routes/Actions.routes');
const notificationsRoutes= require('./src/routes/notifications.routes');
const missionsRoutes     = require('./src/routes/missions.routes');
const auditRoutes        = require('./src/routes/audit.routes');
const planificationRoutes= require('./src/routes/planification.routes');
const uploadRoutes       = require('./src/routes/upload.routes');   // ← NOUVEAU
const trackerRoutes      = require('./src/routes/tracker.routes');
const cartographieRoutes = require('./src/routes/cartographie.routes');

dotenv.config();
const app  = express();
const PORT = process.env.PORT || 4000;

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',').map(o => o.trim());

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS bloqué pour : ${origin}`));
  },
  credentials: true,
}));

app.use(express.json());

// ── Servir les photos uploadées en statique ─────────────────
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// ── Routes ──────────────────────────────────────────────────
app.use('/api/auth',                  authRoutes);
app.use('/api/registration-requests', registrationRoutes);
app.use('/api/users',                 usersRoutes);
app.use('/api/dashboard',             dashboardRoutes);
app.use('/api/rapports',              rapportsRoutes);
app.use('/api/actions',               actionsRoutes);
app.use('/api/notifications',         notificationsRoutes);
app.use('/api/missions',              missionsRoutes);
app.use('/api/audit',                 auditRoutes);
app.use('/api/audit-execution',       auditRoutes);
app.use('/api/planification',         planificationRoutes);
app.use('/api/upload',                uploadRoutes);               // ← NOUVEAU
app.use('/api/tracker',       trackerRoutes);
app.use('/api/cartographie', cartographieRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.use((err, req, res, next) => {
  console.error('❌ Erreur globale:', err.message);
  res.status(500).json({ message: err.message || 'Erreur interne.' });
});

const start = async () => {
  try {
    await sequelize.authenticate();
    console.log('🐘 PostgreSQL connecté via Sequelize');
    await sequelize.sync({ alter: true });
    console.log('✅ Tables synchronisées');
    app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
  } catch (err) {
    console.error('❌ Impossible de connecter PostgreSQL :', err);
    process.exit(1);
  }
};
start();