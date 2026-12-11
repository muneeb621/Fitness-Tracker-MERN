const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        'workout',
        'nutrition',
        'progress',
        'reminder',
        'system',
        'achievement',
        'follower',
        'forum_response',
      ],
      default: 'system',
    },
    read: { type: Boolean, default: false },
    link: { type: String, default: '' },
    // Optional: reference to related resource
    relatedPost: { type: mongoose.Schema.Types.ObjectId, ref: 'ForumPost' },
    relatedUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);