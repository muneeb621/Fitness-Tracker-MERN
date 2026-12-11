const User = require('../models/User');
const Workout = require('../models/Workout');
const Progress = require('../models/Progress');
const WaterLog = require('../models/WaterLog');
const Nutrition = require('../models/Nutrition');
const notify = require('./notify');

const BADGE_DEFS = [
  { id: 'first_workout', title: 'First Rep', description: 'Log your first workout', icon: 'dumbbell', metric: 'workouts', target: 1 },
  { id: 'ten_workouts', title: 'Getting Consistent', description: 'Log 10 workouts', icon: 'dumbbell', metric: 'workouts', target: 10 },
  { id: 'fifty_workouts', title: 'Half Century', description: 'Log 50 workouts', icon: 'trophy', metric: 'workouts', target: 50 },
  { id: 'century_club', title: 'Century Club', description: 'Log 100 workouts', icon: 'trophy', metric: 'workouts', target: 100 },
  { id: 'streak_7', title: 'Week Warrior', description: 'Reach a 7-day streak', icon: 'flame', metric: 'longestStreak', target: 7 },
  { id: 'streak_30', title: 'Unbreakable', description: 'Reach a 30-day streak', icon: 'flame', metric: 'longestStreak', target: 30 },
  { id: 'calorie_10k', title: 'Furnace', description: 'Burn 10,000 calories', icon: 'zap', metric: 'totalCalories', target: 10000 },
  { id: 'calorie_50k', title: 'Inferno', description: 'Burn 50,000 calories', icon: 'zap', metric: 'totalCalories', target: 50000 },
  { id: 'checkin_5', title: 'Tracking Honestly', description: 'Log 5 progress check-ins', icon: 'scale', metric: 'checkins', target: 5 },
  { id: 'variety_5', title: 'All-Rounder', description: 'Train 5 different workout types', icon: 'activity', metric: 'types', target: 5 },
  { id: 'hydration_20l', title: 'Hydration Hero', description: 'Log 20 litres of water', icon: 'droplets', metric: 'waterMl', target: 20000 },
  { id: 'fuel_7', title: 'Fuelled Up', description: 'Log meals on 7 different days', icon: 'utensils', metric: 'nutritionDays', target: 7 },
];

const computeAchievements = async (userId) => {
  const [user, workouts, progressCount, waterLogs, nutritionDays] = await Promise.all([
    User.findById(userId),
    Workout.find({ user: userId }).select('name type date duration caloriesBurned exercises').sort({ date: 1 }),
    Progress.countDocuments({ user: userId }),
    WaterLog.find({ user: userId }).select('amount'),
    Nutrition.distinct('date', { user: userId }),
  ]);

  const totalCalories = workouts.reduce((sum, w) => sum + (w.caloriesBurned || 0), 0);
  const types = new Set(workouts.map((w) => w.type));
  const waterMl = waterLogs.reduce((sum, w) => sum + (w.amount || 0), 0);

  const metrics = {
    workouts: workouts.length,
    longestStreak: user?.streak?.longest || 0,
    totalCalories,
    checkins: progressCount,
    types: types.size,
    waterMl,
    nutritionDays: nutritionDays.length,
  };

  const badges = BADGE_DEFS.map((badge) => {
    const value = metrics[badge.metric] || 0;
    return {
      ...badge,
      value,
      progress: Math.min(Math.round((value / badge.target) * 100), 100),
      earned: value >= badge.target,
    };
  });

  return { user, workouts, metrics, badges };
};

/**
 * Recomputes badges and notifies the user about any newly earned badge.
 * Safe to call after workouts, meals, water, progress entries or streak updates.
 */
const syncAchievements = async (userId) => {
  try {
    const { user, badges } = await computeAchievements(userId);
    if (!user) return [];

    const awarded = new Set(user.awardedBadges || []);
    const newlyEarned = badges.filter((badge) => badge.earned && !awarded.has(badge.id));
    if (newlyEarned.length === 0) return [];

    user.awardedBadges = [...awarded, ...newlyEarned.map((badge) => badge.id)];
    await user.save();

    await Promise.all(
      newlyEarned.map((badge) =>
        notify(userId, {
          title: `Badge earned: ${badge.title}`,
          message: badge.description,
          type: 'achievement',
          link: '/achievements',
        })
      )
    );

    return newlyEarned;
  } catch (err) {
    console.error('Achievement sync failed:', err.message);
    return [];
  }
};

module.exports = { BADGE_DEFS, computeAchievements, syncAchievements };
