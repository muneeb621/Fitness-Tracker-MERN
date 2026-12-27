require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');

const connectDB = require('./config/db');
const { uploadsDir } = require('./config/paths');
const logger = require('./utils/logger');
const { isMailConfigured } = require('./utils/mailer');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

// Behind a reverse proxy (Railway, Render, Heroku, nginx) trust the forwarding
// headers so rate limiting and logging use the real client IP.
const trustProxy = process.env.TRUST_PROXY;
if (trustProxy) {
  const numeric = Number(trustProxy);
  app.set('trust proxy', Number.isNaN(numeric) ? trustProxy : numeric);
} else if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// Data sanitization against NoSQL injection
app.use(mongoSanitize());

// Rate limiting (configurable for busy deployments)
const apiLimiter = rateLimit({
  windowMs: Math.max(1, Number(process.env.RATE_LIMIT_WINDOW_MINUTES) || 15) * 60 * 1000,
  max: Math.max(1, Number(process.env.RATE_LIMIT_MAX) || 500),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts, please try again later' },
});

// Apply rate limiter to all routes
app.use('/api/', apiLimiter);

// CORS — CLIENT_URL accepts a single origin or a comma-separated list.
const parseOrigins = (value = '') =>
  String(value)
    .split(',')
    .map((origin) => origin.replace(/\/+$/, ''))
    .filter(Boolean);

const allowedOrigins = [
  ...parseOrigins(process.env.CLIENT_URL),
  ...parseOrigins(process.env.CLIENT_URLS),
  ...(process.env.NODE_ENV !== 'production'
    ? [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:4173',
        'http://localhost:3000',
        'http://localhost:5000',
      ]
    : []),
];

const isLocalOrigin = (origin) =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

const isVercelPreview =
  process.env.ALLOW_VERCEL_PREVIEWS === 'true'
    ? (origin) => origin.includes('vercel.app')
    : () => false;

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) return cb(null, true);
      // Allow any local dev port in development (Vite may pick 5174+ if 5173 is taken)
      if (process.env.NODE_ENV !== 'production' && isLocalOrigin(normalized))
        return cb(null, true);
      if (isVercelPreview(normalized)) return cb(null, true);
      // Not allowed: omit CORS headers so the browser blocks the response.
      return cb(null, false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Custom morgan format for logging API response times and errors
const morganFormat = ':method :url :status :response-time ms - :res[content-length]';

app.use(morgan(morganFormat, {
  skip: (req, res) => process.env.NODE_ENV === 'test',
  stream: logger.stream,
}));

// Health check
app.get('/api/health', async (req, res) => {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const dbState = states[mongoose.connection.readyState] || 'unknown';
  let dbOk = mongoose.connection.readyState === 1;
  if (dbOk) {
    try {
      await mongoose.connection.db.admin().ping();
    } catch {
      dbOk = false;
    }
  }

  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? 'ok' : 'degraded',
    service: 'FITTRACK API',
    database: { state: dbState, ok: dbOk },
    uptimeSeconds: Math.round(process.uptime()),
    version: process.env.npm_package_version || '1.0.0',
    time: new Date().toISOString(),
  });
});

// API routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/workouts', require('./routes/workoutRoutes'));
app.use('/api/routines', require('./routes/routineRoutes'));
app.use('/api/nutrition', require('./routes/nutritionRoutes'));
app.use('/api/progress', require('./routes/progressRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/reminders', require('./routes/reminderRoutes'));
app.use('/api/support', require('./routes/supportRoutes'));
app.use('/api/community', require('./routes/communityRoutes'));
app.use('/api/gdpr', require('./routes/gdprRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/water', require('./routes/waterRoutes'));
app.use('/api/achievements', require('./routes/achievementRoutes'));

// Chat AI route
app.use('/api/chat', require('./routes/chatRoutes'));

// Insights & patterns
app.use('/api/insights', require('./routes/insightsRoutes'));
app.use('/api/insights', require('./routes/patternRoutes'));

if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// Serve the built React app in production (single-service deploy)
const clientDist = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/^(?!\\/api|\\/uploads).*/', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

const startServer = async () => {
  if (process.env.NODE_ENV === 'production') {
    const hasDbUri = Boolean(
      process.env.MONGO_URI ||
        process.env.MONGODB_URI ||
        process.env.MONGO_URL ||
        process.env.DATABASE_URL
    );
    const missing = [];
    if (!hasDbUri) missing.push('MONGO_URI');
    if (!process.env.JWT_SECRET) missing.push('JWT_SECRET');
    if (missing.length) {
      logger.error(`Missing required production environment variables: ${missing.join(', ')}`);
      process.exit(1);
    }
    if (!isMailConfigured()) {
      logger.warn(
        'Email delivery is not configured (set BREVO_API_KEY or RESEND_API_KEY here; Railway Hobby blocks SMTP ports) — registration and OTP emails will fail in production.'
      );
    }
    if (!process.env.CLIENT_URL && !process.env.CLIENT_URLS) {
      logger.warn('CLIENT_URL is not set — browser requests from your frontend origin will be blocked by CORS.');
    }
    if (!process.env.GROQ_API_KEY) {
      logger.warn(
        process.env.GROK_API_KEY
          ? 'AI coach is using the legacy GROK_API_KEY (xAI). Set GROQ_API_KEY (https://console.groq.com/keys) on Railway for the Groq-powered coach.'
          : 'AI coach is not configured: set GROQ_API_KEY (https://console.groq.com/keys) on Railway.'
      );
    }
  }

  await connectDB();

  const server = app.listen(PORT, () => {
    logger.info(`FITTRACK API running on http://localhost:${PORT} (${process.env.NODE_ENV || 'development'})`);
  });

  // Background jobs (reminders + nightly backups)
  require('./utils/reminderScheduler').startReminderScheduler();
  if (process.env.ENABLE_BACKUPS !== 'false') {
    require('./utils/backup').startScheduledBackup();
  }

  const shutdown = (signal) => {
    logger.info(`${signal} received — shutting down gracefully`);
    server.close(async () => {
      try {
        await mongoose.connection.close();
      } catch {
        /* ignore */
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

// Only start the server when run directly (not when imported by tests)
if (require.main === module) {
  startServer().catch((err) => {
    logger.error(`Failed to start server: ${err.message}`);
    process.exit(1);
  });
}

module.exports = app;