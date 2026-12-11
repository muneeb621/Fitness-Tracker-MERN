const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 60 },
    username: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [30, 'Username must be at most 30 characters'],
      match: [/^[a-z0-9_]+$/, 'Username can only contain letters, numbers and underscores'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    password: { type: String, required: [true, 'Password is required'], minlength: 8, select: false },
    avatar: { type: String, default: '' },
    age: { type: Number, min: 10, max: 100 },
    gender: { type: String, enum: ['male', 'female', 'other', 'prefer-not-to-say'], default: 'prefer-not-to-say' },
    height: { type: Number, min: 50, max: 260 }, // cm
    weight: { type: Number, min: 20, max: 400 }, // kg
    goal: { type: String, enum: ['lose', 'maintain', 'gain'], default: 'maintain' },
    activityLevel: {
      type: String,
      enum: ['sedentary', 'light', 'moderate', 'active', 'athlete'],
      default: 'moderate',
    },
    dailyGoals: {
      calories: { type: Number, default: 2400, min: 500, max: 10000 },
      protein: { type: Number, default: 160, min: 0, max: 600 },
      carbs: { type: Number, default: 260, min: 0, max: 900 },
      fats: { type: Number, default: 70, min: 0, max: 400 },
      water: { type: Number, default: 3000, min: 0, max: 12000 }, // ml
      workoutsPerWeek: { type: Number, default: 4, min: 1, max: 21 },
    },
    preferences: {
      theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
      units: { type: String, enum: ['metric', 'imperial'], default: 'metric' },
      emailNotifications: { type: Boolean, default: true },
      pushNotifications: { type: Boolean, default: true },
      isPublic: { type: Boolean, default: true }, // GDPR privacy visibility
    },
    streak: {
      current: { type: Number, default: 0 },
      longest: { type: Number, default: 0 },
      lastWorkoutDate: { type: Date, default: null },
    },
    // Social following
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // Badges that have already produced a notification, so we only notify once
    awardedBadges: [{ type: String }],
    // GDPR consent
    consentGiven: { type: Boolean, default: false },
    consentDate: { type: Date, default: null },
    // Email verification. Defaults to true so accounts created before this
    // feature existed keep working; registration explicitly sets it to false.
    emailVerified: { type: Boolean, default: true },
    emailVerifiedAt: { type: Date, default: null },
    otpHash: { type: String, default: null, select: false },
    otpExpiresAt: { type: Date, default: null },
    otpAttempts: { type: Number, default: 0 },
    otpLastSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.matchPassword = function (entered) {
  return bcrypt.compare(entered, this.password);
};

userSchema.methods.toPublic = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);