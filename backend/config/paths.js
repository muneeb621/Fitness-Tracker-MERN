require('dotenv').config();
const path = require('path');

const resolveDir = (value, fallback) => (value ? path.resolve(value) : fallback);

const uploadsDir = resolveDir(process.env.UPLOAD_DIR, path.join(__dirname, '..', 'uploads'));
const logsDir = resolveDir(process.env.LOG_DIR, path.join(__dirname, '..', 'logs'));
const backupsDir = resolveDir(process.env.BACKUP_DIR, path.join(__dirname, '..', 'backups'));

module.exports = { uploadsDir, logsDir, backupsDir };
