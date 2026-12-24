const fs = require('fs');
const path = require('path');
const { logsDir: logDir } = require('../config/paths');

const MAX_LOG_BYTES = 5 * 1024 * 1024; // 5 MB per file before rotation

const ensureDir = () => {
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }
};

const rotateIfNeeded = (filePath) => {
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).size >= MAX_LOG_BYTES) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      fs.renameSync(filePath, `${filePath}.${stamp}`);
    }
  } catch {
    /* rotation is best-effort */
  }
};

const writeLine = (fileName, line) => {
  if (process.env.NODE_ENV === 'test' || process.env.LOG_TO_FILE === 'false') return;
  try {
    ensureDir();
    const filePath = path.join(logDir, fileName);
    rotateIfNeeded(filePath);
    fs.appendFileSync(filePath, `${line}\n`);
  } catch (err) {
    // Logging must never crash the request pipeline.
    console.error('Failed to write log entry:', err.message);
  }
};

const timestamp = () => new Date().toISOString();

const logger = {
  info: (message, meta) => {
    const suffix = meta ? ` ${JSON.stringify(meta)}` : '';
    writeLine('app.log', `[${timestamp()}] INFO ${message}${suffix}`);
    if (process.env.NODE_ENV !== 'test') console.log(`[${timestamp()}] ${message}${suffix}`);
  },
  warn: (message, meta) => {
    const suffix = meta ? ` ${JSON.stringify(meta)}` : '';
    writeLine('app.log', `[${timestamp()}] WARN ${message}${suffix}`);
    if (process.env.NODE_ENV !== 'test') console.warn(`[${timestamp()}] ${message}${suffix}`);
  },
  error: (message, meta) => {
    const suffix = meta ? ` ${JSON.stringify(meta)}` : '';
    writeLine('error.log', `[${timestamp()}] ERROR ${message}${suffix}`);
    if (process.env.NODE_ENV !== 'test') console.error(`[${timestamp()}] ${message}${suffix}`);
  },
  // Express/Morgan stream for HTTP access logs.
  stream: {
    write: (message) => writeLine('access.log', message.trim()),
  },
  logDir,
};

module.exports = logger;
