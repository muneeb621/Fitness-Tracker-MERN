const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Notification = require('../models/Notification');
const ForumPost = require('../models/ForumPost');
const Workout = require('../models/Workout');
const Nutrition = require('../models/Nutrition');
const Progress = require('../models/Progress');
const Reminder = require('../models/Reminder');
const SupportTicket = require('../models/SupportTicket');
const WaterLog = require('../models/WaterLog');
const WorkoutRoutine = require('../models/WorkoutRoutine');
const asyncHandler = require('../utils/asyncHandler');
const fs = require('fs');
const path = require('path');
const { uploadsDir } = require('../config/paths');

const fileFromUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  const name = path.basename(url.split('?')[0]);
  if (!name) return null;
  const full = path.join(uploadsDir, name);
  return full.startsWith(uploadsDir + path.sep) ? full : null;
};

const { protect } = require('../middleware/authMiddleware');

// @desc    Get GDPR consent status
// @route   GET /api/gdpr/consent
// @access  Private
router.get('/consent', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('consentGiven consentDate');
    res.json({ consentGiven: user.consentGiven, consentDate: user.consentDate });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Update GDPR consent
// @route   PUT /api/gdpr/consent
// @access  Private
router.put('/consent', protect, async (req, res) => {
  try {
    const { consentGiven } = req.body;
    if (consentGiven === undefined) {
      return res.status(400).json({ message: 'consentGiven is required' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        consentGiven,
        consentDate: consentGiven ? new Date() : null,
      },
      { returnDocument: 'after' }
    ).select('-password');

    res.json({
      message: consentGiven ? 'Consent given and recorded' : 'Consent withdrawn',
      consentGiven: user.consentGiven,
      consentDate: user.consentDate,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Export all user personal data as JSON
// @route   GET /api/gdpr/export
// @access  Private
router.get('/export', protect, async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await User.findById(userId).select('-password');

    // Pull every collection that belongs to this user so the export is complete
    const [notifications, forumPosts, workouts, routines, nutrition, progress, reminders, waterLogs, tickets] =
      await Promise.all([
        Notification.find({ user: userId }).lean(),
        ForumPost.find({ author: userId }).lean(),
        Workout.find({ user: userId }).lean(),
        WorkoutRoutine.find({ user: userId }).lean(),
        Nutrition.find({ user: userId }).lean(),
        Progress.find({ user: userId }).lean(),
        Reminder.find({ user: userId }).lean(),
        WaterLog.find({ user: userId }).lean(),
        SupportTicket.find({ user: userId }).lean(),
      ]);

    const uploadedFiles = [
      user.avatar ? { type: 'avatar', url: user.avatar } : null,
      ...progress.flatMap((entry) =>
        (entry.photos || []).map((url) => ({ type: 'progress-photo', url }))
      ),
    ].filter(Boolean);

    const userData = {
      user: user.toObject(),
      notifications,
      forumPosts,
      workouts,
      workoutRoutines: routines,
      nutrition,
      progress,
      reminders,
      waterLogs,
      supportTickets: tickets,
      uploadedFiles,
      timestamp: new Date().toISOString(),
    };

    res.json({
      message: 'Your personal data exported successfully',
      data: userData,
      format: 'json',
      downloadedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Delete user account (permanent)
// @route   DELETE /api/gdpr/account
// @access  Private
router.delete('/account', protect, asyncHandler(async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const progressEntries = await Progress.find({ user: req.user._id }).select('photos').lean();

    // Delete associated data
    await Promise.all([
      Notification.deleteMany({ user: req.user._id }),
      ForumPost.deleteMany({ author: req.user._id }),
      Workout.deleteMany({ user: req.user._id }),
      WorkoutRoutine.deleteMany({ user: req.user._id }),
      Nutrition.deleteMany({ user: req.user._id }),
      Progress.deleteMany({ user: req.user._id }),
      Reminder.deleteMany({ user: req.user._id }),
      SupportTicket.deleteMany({ user: req.user._id }),
      WaterLog.deleteMany({ user: req.user._id }),
    ]);

    // Remove comments this user wrote on other people's forum posts
    await ForumPost.updateMany(
      { 'comments.author': req.user._id },
      { $pull: { comments: { author: req.user._id } } }
    );

    // Remove user from followers/following of other users
    await User.updateMany(
      { followers: req.user._id },
      { $pull: { followers: req.user._id } }
    );
    await User.updateMany(
      { following: req.user._id },
      { $pull: { following: req.user._id } }
    );

    // Delete uploaded files (avatar + progress photos) from disk
    const files = [
      user?.avatar,
      ...progressEntries.flatMap((entry) => entry.photos || []),
    ]
      .map(fileFromUrl)
      .filter(Boolean);

    await Promise.all(
      [...new Set(files)].map((file) =>
        fs.promises.unlink(file).catch(() => {})
      )
    );

    // Delete the user account
    await User.deleteOne({ _id: req.user._id });

    res.json({
      message: 'Your account has been permanently deleted',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}));

module.exports = router;