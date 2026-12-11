const WaterLog = require('../models/WaterLog');
const asyncHandler = require('../utils/asyncHandler');
const { syncAchievements } = require('../utils/achievements');

const dayRange = (dateStr) => {
  const day = dateStr ? String(dateStr).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const start = new Date(`${day}T00:00:00.000Z`);
  const end = new Date(start.getTime() + 86400000);
  return { start, end };
};

const dailySummary = async (userId, dateStr, goal) => {
  const { start, end } = dayRange(dateStr);
  const entries = await WaterLog.find({ user: userId, date: { $gte: start, $lt: end } }).sort({ createdAt: 1 });
  const total = entries.reduce((sum, e) => sum + (e.amount || 0), 0);
  return {
    entries,
    total,
    goal: goal || 3000,
    date: start.toISOString().slice(0, 10),
  };
};

// @desc Get water intake for a day
// @route GET /api/water?date=YYYY-MM-DD
const getWater = asyncHandler(async (req, res) => {
  res.json(await dailySummary(req.user._id, req.query.date, req.user.dailyGoals?.water));
});

// @desc Add a water log
// @route POST /api/water
const addWater = asyncHandler(async (req, res) => {
  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400);
    throw new Error('A positive amount (ml) is required');
  }

  await WaterLog.create({
    user: req.user._id,
    amount,
    date: req.body.date || Date.now(),
  });

  const summary = await dailySummary(req.user._id, req.body.date, req.user.dailyGoals?.water);
  await syncAchievements(req.user._id);
  res.status(201).json(summary);
});

// @desc Delete a water log
// @route DELETE /api/water/:id
const deleteWater = asyncHandler(async (req, res) => {
  const entry = await WaterLog.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!entry) {
    res.status(404);
    throw new Error('Water log not found');
  }
  res.json({ message: 'Water log deleted', id: req.params.id });
});

module.exports = { getWater, addWater, deleteWater };
