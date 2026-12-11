const mongoose = require('mongoose');

const routineExerciseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sets: { type: Number, min: 0, default: 0 },
    reps: { type: Number, min: 0, default: 0 },
    weight: { type: Number, min: 0, default: 0 },
    distance: { type: Number, min: 0, default: 0 },
    duration: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const workoutRoutineSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: [true, 'Routine name is required'], trim: true, maxlength: 80 },
    type: {
      type: String,
      enum: ['strength', 'cardio', 'hiit', 'yoga', 'mobility', 'sports'],
      default: 'strength',
    },
    notes: { type: String, maxlength: 500, default: '' },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (tags) => tags.length <= 10,
        message: 'A routine can have at most 10 tags',
      },
    },
    exercises: { type: [routineExerciseSchema], default: [] },
  },
  { timestamps: true }
);

workoutRoutineSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('WorkoutRoutine', workoutRoutineSchema);
