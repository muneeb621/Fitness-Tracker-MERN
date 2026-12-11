const Workout = require('../models/Workout');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const notify = require('../utils/notify');
const { syncAchievements } = require('../utils/achievements');
const { computeStreak, dayKey } = require('../utils/streak');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeTags = (tags) => {
  const list = Array.isArray(tags) ? tags : String(tags || '').split(',');
  return [...new Set(list.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean))].slice(0, 10);
};

const syncUserStreak = async (userId) => {
  const workouts = await Workout.find({ user: userId }).select('date');
  const dates = workouts.map((w) => w.date);
  const streak = computeStreak(dates);
  const lastWorkoutDate = dates.length ? new Date(Math.max(...dates.map((d) => d.getTime()))) : null;
  await User.findByIdAndUpdate(userId, {
    streak: { current: streak.current, longest: streak.longest, lastWorkoutDate },
  });
};

// @desc List workouts (filter + paginate)
// @route GET /api/workouts
const getWorkouts = asyncHandler(async (req, res) => {
  const { type, tag, search, from, to, page = 1, limit = 20 } = req.query;
  const query = { user: req.user._id };

  if (type && type !== 'all') query.type = type;
  if (tag && tag !== 'all') query.tags = String(tag).trim().toLowerCase();
  if (search) query.name = { $regex: escapeRegex(search), $options: 'i' };
  if (from || to) {
    query.date = {};
    if (from) query.date.$gte = new Date(`${from}T00:00:00.000Z`);
    if (to) query.date.$lte = new Date(`${to}T23:59:59.999Z`);
  }

  const perPage = Math.min(Number(limit) || 20, 100);
  const skip = (Math.max(Number(page), 1) - 1) * perPage;

  const [workouts, total] = await Promise.all([
    Workout.find(query).sort({ date: -1, createdAt: -1 }).skip(skip).limit(perPage),
    Workout.countDocuments(query),
  ]);

  res.json({ workouts, total, page: Number(page), pages: Math.ceil(total / perPage) || 1 });
});

// @desc Dashboard / weekly stats
// @route GET /api/workouts/stats
const getStats = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const since = new Date(Date.now() - 27 * 86400000);

  const [all, byType, recent] = await Promise.all([
    Workout.find({ user: userId }).select('date duration caloriesBurned'),
    Workout.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$type', count: { $sum: 1 }, minutes: { $sum: '$duration' }, calories: { $sum: '$caloriesBurned' } } },
      { $sort: { count: -1 } },
    ]),
    Workout.find({ user: userId, date: { $gte: since } }).select('date duration caloriesBurned'),
  ]);

  const weekly = [];
  for (let i = 6; i >= 0; i -= 1) {
    const day = new Date(Date.now() - i * 86400000);
    const key = dayKey(day);
    const dayWorkouts = recent.filter((w) => dayKey(w.date) === key);
    weekly.push({
      date: key,
      label: day.toLocaleDateString('en-US', { weekday: 'short' }),
      workouts: dayWorkouts.length,
      minutes: dayWorkouts.reduce((s, w) => s + w.duration, 0),
      calories: dayWorkouts.reduce((s, w) => s + w.caloriesBurned, 0),
    });
  }

  const streak = computeStreak(all.map((w) => w.date));
  const totalMinutes = all.reduce((s, w) => s + w.duration, 0);
  const totalCalories = all.reduce((s, w) => s + w.caloriesBurned, 0);

  res.json({
    totalWorkouts: all.length,
    totalMinutes,
    totalCalories,
    thisWeek: weekly.reduce((s, d) => s + d.workouts, 0),
    weekly,
    byType,
    streak,
  });
});

// @desc Get workout
// @route GET /api/workouts/:id
const getWorkout = asyncHandler(async (req, res) => {
  const workout = await Workout.findOne({ _id: req.params.id, user: req.user._id });
  if (!workout) {
    res.status(404);
    throw new Error('Workout not found');
  }
  res.json(workout);
});

// @desc Create workout
// @route POST /api/workouts
const createWorkout = asyncHandler(async (req, res) => {
  const { name, type, date, duration, caloriesBurned, intensity, notes, exercises, tags } = req.body;
  if (!name || !duration) {
    res.status(400);
    throw new Error('Workout name and duration are required');
  }

  const workout = await Workout.create({
    user: req.user._id,
    name,
    type,
    date: date || Date.now(),
    duration,
    caloriesBurned: caloriesBurned || 0,
    intensity,
    notes,
    tags: normalizeTags(tags),
    exercises: exercises || [],
  });

  const user = req.user;
  await syncUserStreak(user._id);

  await notify(req.user._id, {
    title: 'Workout logged',
    message: `${workout.name} — ${workout.duration} min, ${workout.caloriesBurned} kcal burned. Keep the streak alive!`,
    type: 'workout',
    link: '/workouts',
  });

  await syncAchievements(req.user._id);

  res.status(201).json(workout);
});

// @desc Update workout
// @route PUT /api/workouts/:id
const updateWorkout = asyncHandler(async (req, res) => {
  const workout = await Workout.findOne({ _id: req.params.id, user: req.user._id });
  if (!workout) {
    res.status(404);
    throw new Error('Workout not found');
  }

  const wasCompleted = Boolean(workout.completed);

  ['name', 'type', 'date', 'duration', 'caloriesBurned', 'intensity', 'notes', 'exercises', 'completed'].forEach((f) => {
    if (req.body[f] !== undefined) workout[f] = req.body[f];
  });
  if (req.body.tags !== undefined) workout.tags = normalizeTags(req.body.tags);

  await workout.save();
  await syncUserStreak(req.user._id);

  if (!wasCompleted && workout.completed) {
    await notify(req.user._id, {
      title: 'Workout completed',
      message: `${workout.name} is done — ${workout.duration} min of work banked.`,
      type: 'workout',
      link: '/workouts',
    });
    await syncAchievements(req.user._id);
  }

  res.json(workout);
});

// @desc Delete workout
// @route DELETE /api/workouts/:id
const deleteWorkout = asyncHandler(async (req, res) => {
  const workout = await Workout.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!workout) {
    res.status(404);
    throw new Error('Workout not found');
  }
  await syncUserStreak(req.user._id);
  res.json({ message: 'Workout deleted', id: req.params.id });
});

// @desc Exercise list + per-exercise history
// @route GET /api/workouts/exercise-history?name=...
const getExerciseHistory = asyncHandler(async (req, res) => {
  const workouts = await Workout.find({ user: req.user._id })
    .select('name date exercises')
    .sort({ date: 1 });

  const exercises = new Map();

  workouts.forEach((workout) => {
    (workout.exercises || []).forEach((exercise) => {
      const displayName = String(exercise.name || '').trim();
      if (!displayName) return;

      const weight = Number(exercise.weight) || 0;
      const reps = Number(exercise.reps) || 0;
      const sets = Number(exercise.sets) || 0;
      const distance = Number(exercise.distance) || 0;
      if (weight <= 0 && reps <= 0 && distance <= 0) return;

      const key = displayName.toLowerCase();
      if (!exercises.has(key)) {
        exercises.set(key, { exercise: displayName, points: [] });
      }
      exercises.get(key).points.push({
        date: workout.date,
        workout: workout.name,
        weight,
        reps,
        sets,
        distance,
        volume: weight * reps * Math.max(sets, 1),
      });
    });
  });

  const list = Array.from(exercises.values())
    .map((entry) => ({
      exercise: entry.exercise,
      sessions: entry.points.length,
      bestWeight: Math.max(0, ...entry.points.map((point) => point.weight)),
      bestVolume: Math.max(0, ...entry.points.map((point) => point.volume)),
      lastPerformed: entry.points[entry.points.length - 1].date,
    }))
    .sort((a, b) => b.sessions - a.sessions || a.exercise.localeCompare(b.exercise));

  const requested = req.query.name;
  if (!requested) {
    return res.json({ exercises: list });
  }

  const entry = exercises.get(String(requested).trim().toLowerCase());
  if (!entry) {
    res.status(404);
    throw new Error('No history found for that exercise');
  }

  // Best set per calendar day keeps the chart readable.
  const byDate = new Map();
  entry.points.forEach((point) => {
    const key = point.date.toISOString().slice(0, 10);
    const current = byDate.get(key);
    const isBetter =
      !current ||
      point.weight > current.weight ||
      (point.weight === current.weight && point.volume > current.volume) ||
      (point.weight === current.weight && point.volume === current.volume && point.reps > current.reps);
    if (isBetter) byDate.set(key, point);
  });

  const series = Array.from(byDate.values())
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map((point) => ({
      date: point.date,
      weight: point.weight,
      reps: point.reps,
      sets: point.sets,
      volume: point.volume,
      workout: point.workout,
    }));

  res.json({ exercise: entry.exercise, series });
});

module.exports = {
  getWorkouts,
  getStats,
  getWorkout,
  createWorkout,
  updateWorkout,
  deleteWorkout,
  getExerciseHistory,
};
