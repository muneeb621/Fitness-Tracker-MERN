const Nutrition = require('../models/Nutrition');
const asyncHandler = require('../utils/asyncHandler');
const { syncAchievements } = require('../utils/achievements');

const sum = (entries, key) => entries.reduce((s, e) => s + (Number(e[key]) || 0), 0);
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const dayRange = (dateStr) => {
  const base = dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : new Date();
  const start = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate()));
  const end = new Date(start.getTime() + 86400000);
  return { start, end };
};

// @desc Meals for a day + macro summary
// @route GET /api/nutrition?date=YYYY-MM-DD
const getNutrition = asyncHandler(async (req, res) => {
  const { start, end } = dayRange(req.query.date);
  const entries = await Nutrition.find({ user: req.user._id, date: { $gte: start, $lt: end } }).sort({ createdAt: 1 });

  const goals = req.user.dailyGoals || {};
  const summary = {
    calories: sum(entries, 'calories'),
    protein: sum(entries, 'protein'),
    carbs: sum(entries, 'carbs'),
    fats: sum(entries, 'fats'),
    meals: entries.length,
    goals: {
      calories: goals.calories || 2400,
      protein: goals.protein || 160,
      carbs: goals.carbs || 260,
      fats: goals.fats || 70,
    },
  };

  res.json({ entries, summary, date: start.toISOString().slice(0, 10) });
});

// @desc 7-day calorie trend
// @route GET /api/nutrition/trend
const getTrend = asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - 6 * 86400000);
  since.setUTCHours(0, 0, 0, 0);
  const entries = await Nutrition.find({ user: req.user._id, date: { $gte: since } }).select('date calories protein carbs fats');

  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const dayEntries = entries.filter((e) => e.date.toISOString().slice(0, 10) === key);
    days.push({
      date: key,
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      calories: sum(dayEntries, 'calories'),
      protein: sum(dayEntries, 'protein'),
      carbs: sum(dayEntries, 'carbs'),
      fats: sum(dayEntries, 'fats'),
    });
  }

  res.json({ days, goal: req.user.dailyGoals?.calories || 2400 });
});

// @desc Search and filter meal history
// @route GET /api/nutrition/history?search=&mealType=&from=&to=
const getHistory = asyncHandler(async (req, res) => {
  const { search, mealType, from, to, page = 1, limit = 30 } = req.query;
  const query = { user: req.user._id };

  if (search) query.name = { $regex: escapeRegex(search), $options: 'i' };
  if (mealType && mealType !== 'all') query.mealType = mealType;
  if (from || to) {
    query.date = {};
    if (from) query.date.$gte = new Date(`${from}T00:00:00.000Z`);
    if (to) query.date.$lte = new Date(`${to}T23:59:59.999Z`);
  }

  const perPage = Math.min(Number(limit) || 30, 100);
  const currentPage = Math.max(Number(page) || 1, 1);
  const skip = (currentPage - 1) * perPage;

  const [entries, total, totalsAgg] = await Promise.all([
    Nutrition.find(query).sort({ date: -1, createdAt: -1 }).skip(skip).limit(perPage),
    Nutrition.countDocuments(query),
    Nutrition.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          calories: { $sum: '$calories' },
          protein: { $sum: '$protein' },
          carbs: { $sum: '$carbs' },
          fats: { $sum: '$fats' },
        },
      },
    ]),
  ]);

  const totals = totalsAgg[0] || { calories: 0, protein: 0, carbs: 0, fats: 0 };

  res.json({
    entries,
    total,
    page: currentPage,
    pages: Math.ceil(total / perPage) || 1,
    totals: {
      calories: totals.calories || 0,
      protein: totals.protein || 0,
      carbs: totals.carbs || 0,
      fats: totals.fats || 0,
    },
  });
});

// @desc Create meal
// @route POST /api/nutrition
const createMeal = asyncHandler(async (req, res) => {
  const { name, mealType, date, calories, protein, carbs, fats, servings, notes } = req.body;
  if (!name || calories === undefined || calories === '') {
    res.status(400);
    throw new Error('Meal name and calories are required');
  }

  const meal = await Nutrition.create({
    user: req.user._id,
    name,
    mealType,
    date: date || Date.now(),
    calories,
    protein: protein || 0,
    carbs: carbs || 0,
    fats: fats || 0,
    servings: servings || 1,
    notes,
  });

  await syncAchievements(req.user._id);

  res.status(201).json(meal);
});

// @desc Update meal
// @route PUT /api/nutrition/:id
const updateMeal = asyncHandler(async (req, res) => {
  const meal = await Nutrition.findOne({ _id: req.params.id, user: req.user._id });
  if (!meal) {
    res.status(404);
    throw new Error('Meal not found');
  }
  ['name', 'mealType', 'date', 'calories', 'protein', 'carbs', 'fats', 'servings', 'notes'].forEach((f) => {
    if (req.body[f] !== undefined) meal[f] = req.body[f];
  });
  await meal.save();
  res.json(meal);
});

// @desc Delete meal
// @route DELETE /api/nutrition/:id
const deleteMeal = asyncHandler(async (req, res) => {
  const meal = await Nutrition.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!meal) {
    res.status(404);
    throw new Error('Meal not found');
  }
  res.json({ message: 'Meal deleted', id: req.params.id });
});

module.exports = { getNutrition, getTrend, getHistory, createMeal, updateMeal, deleteMeal };
