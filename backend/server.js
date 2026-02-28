const express            = require('express');
const cors               = require('cors');
const dotenv             = require('dotenv');
const sequelize          = require('./src/config/database');
const authRoutes         = require('./src/routes/auth.routes');
const registrationRoutes = require('./src/routes/registration.routes');
const usersRoutes        = require('./src/routes/users.routes');
const dashboardRoutes    = require('./src/routes/dashboard.routes'); // ✅ AJOUT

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

app.use('/api/auth',                  authRoutes);
app.use('/api/registration-requests', registrationRoutes);
app.use('/api/users',                 usersRoutes);
app.use('/api/dashboard',             dashboardRoutes); // ✅ AJOUT

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

const start = async () => {
  try {
    await sequelize.authenticate();
    console.log('🐘 PostgreSQL connecté via Sequelize');
    // NOTE: alter: true est pratique en dév, mais dangereux en production
    await sequelize.sync({ alter: true });
    console.log('✅ Tables synchronisées');
    app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
  } catch (err) {
    console.error('❌ Impossible de connecter PostgreSQL :', err);
    process.exit(1);
  }
};

start();