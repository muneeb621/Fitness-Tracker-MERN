const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendNotificationEmail } = require('./mailer');

/**
 * Creates an in-app notification and, when `email` is true, sends an email.
 * Delivery respects the user's notification preferences:
 *   - preferences.pushNotifications -> in-app bell records
 *   - preferences.emailNotifications -> email
 * Pass force: true to bypass the in-app preference (e.g. account alerts).
 */
const notify = async (
  userId,
  { title, message, type = 'system', link = '', email = false, force = false }
) => {
  let created = null;

  try {
    const user = await User.findById(userId).select('email name preferences');
    const prefs = user?.preferences || {};

    if (force || prefs.pushNotifications !== false) {
      created = await Notification.create({ user: userId, title, message, type, link });
    }

    if (email && user?.email && prefs.emailNotifications !== false) {
      await sendNotificationEmail({
        to: user.email,
        title,
        message,
        link: link && link.startsWith('http') ? link : '',
      });
    }
  } catch (err) {
    console.error('Notification failed:', err.message);
    return null;
  }

  return created;
};

module.exports = notify;
