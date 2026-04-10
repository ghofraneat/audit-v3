// src/app.js
const express = require('express');
const cors    = require('cors');
const helmet  = require('helmet');
const morgan  = require('morgan');
const routes  = require('./routes');
const { errorMiddleware, notFoundMiddleware } = require('./middleware/error.middleware');
const logger  = require('./utils/logger');
const swaggerUi   = require('swagger-ui-express');
const swaggerSpec  = require('./config/swagger');
const { startCron } = require('./cron');

const app = express();

// --- Swagger API Docs ---
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// --- Security headers ---
app.use(helmet());

// --- CORS ---
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true,
}));

// --- Body parser ---
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// --- HTTP logging ---
app.use(morgan('combined', {
  stream: { write: (message) => logger.http(message.trim()) }
}));

// --- Health check ---
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
  });
});

// --- Toutes les routes API (chatbot inclus via routes/index.js) ---
app.use('/api', routes);

// --- 404 handler ---
app.use(notFoundMiddleware);

// --- Error handler (must be last) ---
app.use(errorMiddleware);

app.listen(PORT, () => {
  console.log(`Serveur sur port ${PORT}`);
  startCron();
});

module.exports = app;