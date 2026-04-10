const corsOptions = {
  origin: (origin, callback) => {
    // Récupération des origins depuis le .env (ex: http://localhost:5173,https://mon-site.com)
    const envOrigins = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : [];
    
    // Origins autorisées par défaut en développement
    const localOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000'];
    
    const allowedOrigins = [...envOrigins, ...localOrigins];

    // 1. Autoriser les requêtes sans origine (comme Postman ou les outils serveurs)
    // 2. Vérifier si l'origine est dans notre liste
    // 3. Vérifier si on a mis '*' dans le .env
    if (!origin || allowedOrigins.includes(origin) || envOrigins.includes('*')) {
      callback(null, true);
    } else {
      console.error(`CORS Bloqué pour l'origine : ${origin}`);
      callback(new Error('Non autorisé par CORS'));
    }
  },
  credentials: true, // Requis pour envoyer des cookies ou le header Authorization
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With', 
    'Accept', 
    'Origin'
  ],
  exposedHeaders: ['X-Total-Count', 'X-Page', 'X-Per-Page'],
  maxAge: 86400 // Cache la réponse pre-flight pendant 24h
};

module.exports = corsOptions;