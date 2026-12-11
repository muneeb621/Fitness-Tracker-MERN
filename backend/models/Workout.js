const mongoose = require('mongoose');

const exerciseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sets: { type: Number, min: 0, default: 0 },
    reps: { type: Number, min: 0, default: 0 },
    weight: { type: Number, min: 0, default: 0 }, // kg
    distance: { type: Number, min: 0, default: 0 }, // km
    duration: { type: Number, min: 0, default: 0 }, // minutes
  },
  { _id: false }
);

const workoutSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: [true, 'Workout name is required'], trim: true, maxlength: 80 },
    type: {
      type: String,
      required: true,
      enum: ['strength', 'cardio', 'hiit', 'yoga', 'mobility', 'sports'],
      default: 'strength',
    },
    date: { type: Date, required: true, default: Date.now },
    duration: { type: Number, required: true, min: 1, max: 600 }, // minutes
    caloriesBurned: { type: Number, min: 0, max: 10000, default: 0 },
    intensity: { type: String, enum: ['low', 'moderate', 'high'], default: 'moderate' },
    notes: { type: String, maxlength: 500, default: '' },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (tags) => tags.length <= 10,
        message: 'A workout can have at most 10 tags',
      },
    },
    exercises: { type: [exerciseSchema], default: [] },
    completed: { type: Boolean, default: true },
  },
  { timestamps: true }
);

workoutSchema.index({ user: 1, date: -1 });

module.exports = mongoose.model('Workout', workoutSchema);
