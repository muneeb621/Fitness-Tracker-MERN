const mongoose = require('mongoose');

const reminderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: [true, 'Reminder title is required'], trim: true, maxlength: 80 },
    time: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm format'],
    },
    days: {
      type: [Number],
      default: [1, 2, 3, 4, 5, 6, 0],
      validate: {
        validator: (v) => v.every((d) => Number.isInteger(d) && d >= 0 && d <= 6),
        message: 'Days must be integers 0-6',
      },
    },
    type: {
      type: String,
      enum: ['workout', 'meal', 'water', 'sleep', 'weigh-in', 'custom'],
      default: 'workout',
    },
    note: { type: String, maxlength: 200, default: '' },
    enabled: { type: Boolean, default: true },
    lastSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Reminder', reminderSchema);
