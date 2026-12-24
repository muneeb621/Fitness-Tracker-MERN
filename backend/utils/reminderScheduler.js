const Reminder = require('../models/Reminder');
const notify = require('./notify');

const CHECK_INTERVAL_MS = 60 * 1000;

const startOfToday = (now) => new Date(now.getFullYear(), now.getMonth(), now.getDate());

const tick = async () => {
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const dayOfWeek = now.getDay();
  const todayStart = startOfToday(now);

  const due = await Reminder.find({ enabled: true, days: dayOfWeek, time: hhmm });

  for (const reminder of due) {
    if (reminder.lastSentAt && reminder.lastSentAt >= todayStart) continue;

    // Claim the reminder atomically so a restart or overlapping tick cannot double-send
    const claimed = await Reminder.findOneAndUpdate(
      {
        _id: reminder._id,
        $or: [{ lastSentAt: null }, { lastSentAt: { $lt: todayStart } }],
      },
      { $set: { lastSentAt: now } },
      { returnDocument: 'after' }
    );
    if (!claimed) continue;

    await notify(claimed.user, {
      title: claimed.title,
      message: claimed.note || `It's ${claimed.time} — time for ${claimed.title.toLowerCase()}.`,
      type: 'reminder',
      link: '/reminders',
      email: true,
    });
  }
};

const safeTick = () => tick().catch((err) => console.error('Reminder scheduler error:', err.message));

const startReminderScheduler = () => {
  const interval = setInterval(safeTick, CHECK_INTERVAL_MS);
  interval.unref?.();
  setTimeout(safeTick, 5000).unref?.();
  console.log('Reminder scheduler started (checks every minute)');
  return interval;
};

module.exports = { startReminderScheduler, tick };
