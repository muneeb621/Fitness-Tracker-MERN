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
const logger = require('./utils/logger');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();
// Security middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// Data sanitization against NoSQL injection
app.use(mongoSanitize());

// Rate limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts, please try again later' },
});

// Apply rate limiter to all routes
app.use('/api/', authLimiter);

// CORS
const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://localhost:3000',
  'http://localhost:5000',
].filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      // Allow any local dev port (Vite may pick 5174+ if 5173 is taken)
      if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return cb(null, true);
      return cb(new Error('Not allowed by CORS'));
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
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Serve the built React app in production (single-service deploy)
const clientDist = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/uploads).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

// Only start the server when run directly (not when imported by tests)
if (require.main === module) {
  connectDB().then(() => {
    app.listen(PORT, () => {
      logger.info(`FITTRACK API running on http://localhost:${PORT} (${process.env.NODE_ENV || 'development'})`);
    });

    // Background jobs (reminders + nightly backups)
    require('./utils/reminderScheduler').startReminderScheduler();
    if (process.env.ENABLE_BACKUPS !== 'false') {
      require('./utils/backup').startScheduledBackup();
    }
  });
}

module.exports = app;