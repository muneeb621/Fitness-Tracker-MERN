const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Notification = require('../models/Notification');
const ForumPost = require('../models/ForumPost');
const Progress = require('../models/Progress');
const Nutrition = require('../models/Nutrition');
const Workout = require('../models/Workout');
const WorkoutRoutine = require('../models/WorkoutRoutine');
const Reminder = require('../models/Reminder');
const WaterLog = require('../models/WaterLog');
const SupportTicket = require('../models/SupportTicket');

const { backupsDir: backupDir } = require('../config/paths');

// Ensure backups directory exists
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

/**
 * Export all MongoDB collections to JSON files in the backups directory
 * @returns {Object} Summary of backup operation
 */
const exportData = async () => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `backup-${timestamp}`);
  fs.mkdirSync(backupPath, { recursive: true });

  const collections = [
    { name: 'users', model: User },
    { name: 'notifications', model: Notification },
    { name: 'forumPosts', model: ForumPost },
    { name: 'progress', model: Progress },
    { name: 'nutritions', model: Nutrition },
    { name: 'workouts', model: Workout },
    { name: 'workoutRoutines', model: WorkoutRoutine },
    { name: 'reminders', model: Reminder },
    { name: 'waterLogs', model: WaterLog },
    { name: 'supportTickets', model: SupportTicket },
  ];

  const exportedCounts = {};
  const errors = [];

  for (const { name, model } of collections) {
    try {
      const docs = await model.find({}, { __v: 0 }); // exclude version key
      const filePath = path.join(backupPath, `${name}.json`);
      fs.writeFileSync(filePath, JSON.stringify(docs, null, 2));
      exportedCounts[name] = docs.length;
    } catch (err) {
      errors.push(`${name}: ${err.message}`);
      console.error(`Backup export error for ${name}:`, err.message);
    }
  }

  return {
    success: errors.length === 0,
    timestamp,
    backupPath,
    exportedCounts,
    errors,
  };
};

const pruneOldBackups = (keep = 14) => {
  try {
    const dirs = fs
      .readdirSync(backupDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name.startsWith('backup-'))
      .map((entry) => entry.name)
      .sort();
    dirs.slice(0, Math.max(dirs.length - keep, 0)).forEach((name) => {
      fs.rmSync(path.join(backupDir, name), { recursive: true, force: true });
    });
  } catch (err) {
    console.error('Backup pruning failed:', err.message);
  }
};

const runBackup = async () => {
  const result = await exportData();
  if (result.success) pruneOldBackups();
  return result;
};

const msUntilNext2am = () => {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 2, 0, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  return next.getTime() - now.getTime();
};

const scheduleNext = () => {
  const timer = setTimeout(async () => {
    try {
      const result = await runBackup();
      console.log(`[${new Date().toISOString()}] Scheduled backup completed: ${JSON.stringify(result.exportedCounts)}`);
    } catch (err) {
      console.error('Scheduled backup failed:', err.message);
    } finally {
      scheduleNext();
    }
  }, msUntilNext2am());
  timer.unref?.();
};

/**
 * Scheduled backup runner - exports data daily at 2:00 AM
 */
const startScheduledBackup = () => {
  scheduleNext();
  console.log('Scheduled backup task started (daily at 2:00 AM)');
};

/**
 * Manual backup trigger - exports all data now
 */
const triggerBackup = async () => runBackup();

module.exports = { exportData: runBackup, startScheduledBackup, triggerBackup };
