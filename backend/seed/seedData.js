require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Workout = require('../models/Workout');
const WorkoutRoutine = require('../models/WorkoutRoutine');
const Nutrition = require('../models/Nutrition');
const Progress = require('../models/Progress');
const Notification = require('../models/Notification');
const Reminder = require('../models/Reminder');
const SupportTicket = require('../models/SupportTicket');
const WaterLog = require('../models/WaterLog');
const ForumPost = require('../models/ForumPost');
const { computeStreak } = require('../utils/streak');

const DEMO_EMAIL = 'demo@fittrack.com';
const DEMO_PASSWORD = 'demo1234';

const daysAgo = (n, hour = 18, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, minute, 0, 0);
  return d;
};

const workoutTemplates = [
  { name: 'Push Day — Chest & Triceps', type: 'strength', duration: 62, caloriesBurned: 480, intensity: 'high' },
  { name: 'Pull Day — Back & Biceps', type: 'strength', duration: 58, caloriesBurned: 450, intensity: 'high' },
  { name: 'Leg Day — Squat Focus', type: 'strength', duration: 70, caloriesBurned: 560, intensity: 'high' },
  { name: 'Morning Run — 5K', type: 'cardio', duration: 32, caloriesBurned: 340, intensity: 'moderate' },
  { name: 'HIIT Conditioning', type: 'hiit', duration: 24, caloriesBurned: 310, intensity: 'high' },
  { name: 'Mobility & Stretch', type: 'mobility', duration: 20, caloriesBurned: 80, intensity: 'low' },
  { name: 'Vinyasa Yoga Flow', type: 'yoga', duration: 45, caloriesBurned: 180, intensity: 'low' },
  { name: 'Boxing Pad Work', type: 'sports', duration: 40, caloriesBurned: 420, intensity: 'high' },
  { name: 'Upper Body Hypertrophy', type: 'strength', duration: 55, caloriesBurned: 430, intensity: 'moderate' },
  { name: 'Treadmill Intervals', type: 'cardio', duration: 28, caloriesBurned: 300, intensity: 'moderate' },
];

const exercisesFor = (type) => {
  if (type === 'cardio') {
    return [{ name: 'Treadmill run', distance: 5, duration: 32, sets: 1, reps: 0, weight: 0 }];
  }
  if (type === 'hiit') {
    return [
      { name: 'Burpees', sets: 4, reps: 12 },
      { name: 'Kettlebell swings', sets: 4, reps: 20, weight: 16 },
      { name: 'Mountain climbers', sets: 4, reps: 30 },
    ];
  }
  if (type === 'yoga' || type === 'mobility') {
    return [{ name: 'Full body flow', sets: 1, reps: 0, duration: 45 }];
  }
  return [
    { name: 'Barbell bench press', sets: 4, reps: 8, weight: 80 },
    { name: 'Incline dumbbell press', sets: 3, reps: 10, weight: 30 },
    { name: 'Cable fly', sets: 3, reps: 15, weight: 15 },
    { name: 'Triceps rope pushdown', sets: 3, reps: 12, weight: 25 },
  ];
};

const mealPlan = [
  { name: 'Oats, whey & blueberries', mealType: 'breakfast', calories: 480, protein: 38, carbs: 62, fats: 9 },
  { name: 'Greek yogurt & honey', mealType: 'snack', calories: 220, protein: 18, carbs: 24, fats: 6 },
  { name: 'Grilled chicken, rice & broccoli', mealType: 'lunch', calories: 720, protein: 55, carbs: 82, fats: 16 },
  { name: 'Protein shake', mealType: 'snack', calories: 180, protein: 30, carbs: 8, fats: 3 },
  { name: 'Salmon, quinoa & asparagus', mealType: 'dinner', calories: 650, protein: 46, carbs: 48, fats: 26 },
  { name: 'Cottage cheese & almonds', mealType: 'snack', calories: 260, protein: 24, carbs: 10, fats: 14 },
];

const run = async () => {
  await connectDB();

  const existing = await User.findOne({ email: DEMO_EMAIL });
  if (existing) {
    await Promise.all([
      Workout.deleteMany({ user: existing._id }),
      WorkoutRoutine.deleteMany({ user: existing._id }),
      Nutrition.deleteMany({ user: existing._id }),
      Progress.deleteMany({ user: existing._id }),
      Notification.deleteMany({ user: existing._id }),
      Reminder.deleteMany({ user: existing._id }),
      SupportTicket.deleteMany({ user: existing._id }),
      WaterLog.deleteMany({ user: existing._id }),
      ForumPost.deleteMany({ author: existing._id }),
    ]);
    await User.updateMany({ followers: existing._id }, { $pull: { followers: existing._id } });
    await User.updateMany({ following: existing._id }, { $pull: { following: existing._id } });
    await existing.deleteOne();
    console.log('Cleared previous demo data');
  }

  const user = await User.create({
    name: 'Alex Carter',
    username: 'alexcarter',
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    age: 29,
    gender: 'male',
    height: 180,
    weight: 82.4,
    goal: 'lose',
    activityLevel: 'active',
    dailyGoals: { calories: 2400, protein: 180, carbs: 240, fats: 70, water: 3000, workoutsPerWeek: 4 },
    streak: { current: 0, longest: 0, lastWorkoutDate: null },
    emailVerified: true,
    emailVerifiedAt: new Date(),
  });

  // Workouts across the last 30 days (skip some rest days)
  const workouts = [];
  const dayOffsets = [0, 1, 2, 4, 5, 6, 8, 9, 11, 12, 13, 15, 16, 18, 19, 20, 22, 23, 25, 26, 27, 29];
  dayOffsets.forEach((offset, i) => {
    const tpl = workoutTemplates[i % workoutTemplates.length];
    workouts.push({
      user: user._id,
      ...tpl,
      date: daysAgo(offset, 7 + (i % 11), (i * 7) % 60),
      notes: offset % 3 === 0 ? 'Felt strong. Progressive overload on the main lifts.' : '',
      tags: tpl.type === 'strength' ? ['strength', 'lifting'] : [tpl.type],
      exercises: exercisesFor(tpl.type),
      completed: true,
    });
  });
  await Workout.insertMany(workouts);

  await WorkoutRoutine.insertMany([
    {
      user: user._id,
      name: 'Push Day — Chest & Triceps',
      type: 'strength',
      tags: ['push', 'upper-body'],
      notes: 'Warm up shoulders for 8 minutes. Rest 90s between working sets.',
      exercises: [
        { name: 'Barbell bench press', sets: 4, reps: 8, weight: 80 },
        { name: 'Incline dumbbell press', sets: 3, reps: 10, weight: 30 },
        { name: 'Cable fly', sets: 3, reps: 15, weight: 15 },
        { name: 'Triceps rope pushdown', sets: 3, reps: 12, weight: 25 },
      ],
    },
    {
      user: user._id,
      name: 'Morning Run — 5K',
      type: 'cardio',
      tags: ['run', 'morning'],
      notes: 'Easy pace, keep heart rate in zone 2.',
      exercises: [{ name: 'Treadmill run', sets: 1, reps: 0, weight: 0, distance: 5, duration: 32 }],
    },
  ]);

  const streak = computeStreak(workouts.map((w) => w.date));
  await User.findByIdAndUpdate(user._id, {
    streak: {
      current: streak.current,
      longest: streak.longest,
      lastWorkoutDate: new Date(Math.max(...workouts.map((w) => w.date.getTime()))),
    },
  });

  // Nutrition for the last 7 days
  const nutrition = [];
  for (let d = 0; d < 7; d += 1) {
    const meals = mealPlan.slice(0, d === 0 ? 4 : 6);
    meals.forEach((m, i) => {
      nutrition.push({
        user: user._id,
        ...m,
        date: daysAgo(d, 7 + i * 3, 15),
        servings: 1,
      });
    });
  }
  await Nutrition.insertMany(nutrition);

  // Progress check-ins (weekly, trending down)
  const progress = [
    { date: daysAgo(42, 7), weight: 86.2, bodyFat: 22.4, muscleMass: 61.2, chest: 104, waist: 91, hips: 100, arms: 36, thighs: 58, notes: 'Starting point. Time to get to work.' },
    { date: daysAgo(35, 7), weight: 85.4, bodyFat: 21.8, muscleMass: 61.6, chest: 104, waist: 90, hips: 99, arms: 36.2, thighs: 58.5 },
    { date: daysAgo(28, 7), weight: 84.6, bodyFat: 21.2, muscleMass: 61.9, chest: 104.5, waist: 89, hips: 99, arms: 36.5, thighs: 59 },
    { date: daysAgo(21, 7), weight: 83.9, bodyFat: 20.5, muscleMass: 62.3, chest: 105, waist: 88, hips: 98, arms: 36.8, thighs: 59.2 },
    { date: daysAgo(14, 7), weight: 83.2, bodyFat: 19.9, muscleMass: 62.7, chest: 105, waist: 87, hips: 98, arms: 37, thighs: 59.5 },
    { date: daysAgo(7, 7), weight: 82.8, bodyFat: 19.4, muscleMass: 63, chest: 105.5, waist: 86, hips: 97, arms: 37.2, thighs: 59.8 },
    { date: daysAgo(0, 7), weight: 82.4, bodyFat: 19.1, muscleMass: 63.2, chest: 105.5, waist: 85, hips: 97, arms: 37.4, thighs: 60 },
  ];
  await Progress.insertMany(
    progress.map((p, index) => ({
      user: user._id,
      ...p,
      restingHeartRate: 66 - index,
      vo2Max: Number((44.2 + index * 0.6).toFixed(1)),
      runTime5k: Number((27.5 - index * 0.5).toFixed(1)),
      benchPress: 80 + index * 2.5,
      squat: 120 + index * 4,
      deadlift: 150 + index * 5,
    }))
  );

  // Water logs for the last 7 days (a few bottles each day)
  const water = [];
  for (let d = 0; d < 7; d += 1) {
    const bottles = d === 0 ? [500, 250] : [500, 500, 250, 500];
    bottles.forEach((amount, i) => {
      water.push({ user: user._id, amount, date: daysAgo(d, 8 + i * 3, 10) });
    });
  }
  await WaterLog.insertMany(water);

  // Reminders
  await Reminder.insertMany([
    { user: user._id, title: 'Morning run', time: '06:30', days: [1, 3, 5], type: 'workout', note: '5K easy pace before work', enabled: true },
    { user: user._id, title: 'Drink water', time: '10:00', days: [0, 1, 2, 3, 4, 5, 6], type: 'water', note: '500 ml', enabled: true },
    { user: user._id, title: 'Log lunch', time: '13:00', days: [0, 1, 2, 3, 4, 5, 6], type: 'meal', enabled: true },
    { user: user._id, title: 'Evening lift', time: '18:00', days: [1, 2, 4, 6], type: 'workout', note: 'Push / pull split', enabled: true },
    { user: user._id, title: 'Weekly weigh-in', time: '07:00', days: [0], type: 'weigh-in', note: 'Same time, same conditions', enabled: false },
  ]);

  // Notifications
  await Notification.insertMany([
    { user: user._id, title: 'Welcome to FITTRACK', message: 'Your journey starts now. Log your first workout and start building momentum.', type: 'system', read: true, createdAt: daysAgo(42, 8) },
    { user: user._id, title: 'New personal best', message: 'Bench press 80 kg × 8 — up 5 kg from last month. Strong work.', type: 'achievement', read: true, createdAt: daysAgo(6, 19) },
    { user: user._id, title: '4-day streak', message: 'You have trained 4 days in a row. Keep the momentum going.', type: 'workout', read: false, createdAt: daysAgo(2, 20) },
    { user: user._id, title: 'Weekly check-in due', message: 'Log your weight and measurements to keep your progress chart accurate.', type: 'progress', read: false, link: '/progress', createdAt: daysAgo(1, 7) },
    { user: user._id, title: 'Hydration reminder', message: 'You are 600 ml behind your daily water goal.', type: 'reminder', read: false, createdAt: daysAgo(0, 15) },
  ]);

  // Support ticket
  await SupportTicket.create({
    user: user._id,
    subject: 'How do I adjust my macro targets?',
    category: 'account',
    priority: 'low',
    status: 'in-progress',
    message: 'I want to increase protein to 200 g per day. Where can I change my daily goals?',
    replies: [
      { sender: 'support', message: 'Great question. Head to Settings → Daily Goals and update your protein target. It applies to your dashboard immediately.' },
      { sender: 'user', message: 'Found it, thanks!' },
    ],
  });

  console.log('Seed complete');
  console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  await mongoose.connection.close();
  process.exit(0);
};

run().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.connection.close();
  process.exit(1);
});
