const express = require('express');
const router = express.Router();
const Workout = require('../models/Workout');
const Nutrition = require('../models/Nutrition');
const Progress = require('../models/Progress');
const asyncHandler = require('../utils/asyncHandler');
const { protect } = require('../middleware/authMiddleware');

const buildReport = async (userId, startDate, endDate) => {
  const range = { $gte: startDate, $lt: endDate };

  const [workouts, nutrition, progress] = await Promise.all([
    Workout.find({ user: userId, date: range }).sort({ date: 1 }),
    Nutrition.find({ user: userId, date: range }).sort({ date: 1 }),
    Progress.find({ user: userId, date: range }).sort({ date: 1 }),
  ]);

  const totalWorkouts = workouts.length;
  const totalCaloriesBurned = workouts.reduce((sum, w) => sum + (w.caloriesBurned || 0), 0);
  const totalMinutes = workouts.reduce((sum, w) => sum + (w.duration || 0), 0);
  const totalNutritionCalories = nutrition.reduce((sum, n) => sum + (n.calories || 0), 0);
  const avgWeight = progress.length > 0
    ? progress.reduce((sum, p) => sum + (p.weight || 0), 0) / progress.length
    : null;

  return {
    workouts,
    nutrition,
    progress,
    summaries: {
      totalWorkouts,
      totalMinutes,
      totalCaloriesBurned,
      totalNutritionCalories,
      avgWeight: avgWeight == null ? null : Number(avgWeight.toFixed(1)),
    },
  };
};

// @desc    Get monthly report data
// @route   GET /api/reports/monthly?month=11&year=2026
// @access  Private
router.get('/monthly', protect, asyncHandler(async (req, res) => {
  const { month, year } = req.query;
  const targetMonth = parseInt(month, 10) || new Date().getMonth() + 1;
  const targetYear = parseInt(year, 10) || new Date().getFullYear();

  if (targetMonth < 1 || targetMonth > 12) {
    res.status(400);
    throw new Error('Month must be between 1 and 12');
  }

  // Selected month range: [first day 00:00, first day of next month 00:00)
  const startDate = new Date(Date.UTC(targetYear, targetMonth - 1, 1));
  const endDate = new Date(Date.UTC(targetYear, targetMonth, 1));

  const report = await buildReport(req.user._id, startDate, endDate);

  res.json({
    month: targetMonth,
    year: targetYear,
    ...report,
  });
}));

// @desc    Get report data for a custom date range
// @route   GET /api/reports/range?from=YYYY-MM-DD&to=YYYY-MM-DD
// @access  Private
router.get('/range', protect, asyncHandler(async (req, res) => {
  const { from, to } = req.query;

  if (!from || !to) {
    res.status(400);
    throw new Error('Both from and to dates are required');
  }

  const startDate = new Date(`${from}T00:00:00.000Z`);
  const endDate = new Date(`${to}T00:00:00.000Z`);

  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    res.status(400);
    throw new Error('Dates must be valid YYYY-MM-DD values');
  }

  if (startDate > endDate) {
    res.status(400);
    throw new Error('The from date must be on or before the to date');
  }

  // Make `to` inclusive by using midnight of the following day
  const exclusiveEnd = new Date(endDate.getTime() + 86400000);

  if (exclusiveEnd - startDate > 366 * 86400000) {
    res.status(400);
    throw new Error('Custom ranges are limited to one year');
  }

  const report = await buildReport(req.user._id, startDate, exclusiveEnd);

  res.json({
    from: from,
    to: to,
    ...report,
  });
}));

// @desc    Get available months for reporting
// @route   GET /api/reports/available-months
// @access  Private
router.get('/available-months', protect, asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const [workoutDates, progressDates, nutritionDates] = await Promise.all([
    Workout.distinct('date', { user: userId }),
    Progress.distinct('date', { user: userId }),
    Nutrition.distinct('date', { user: userId }),
  ]);

  const allTimestamps = [...workoutDates, ...progressDates, ...nutritionDates]
    .filter((date) => date)
    .map((date) => new Date(date));

  if (allTimestamps.length === 0) {
    return res.json({ months: [], message: 'No data found' });
  }

  const monthSet = new Set();
  allTimestamps.forEach((date) => {
    monthSet.add(`${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`);
  });

  const months = Array.from(monthSet)
    .sort((a, b) => a.localeCompare(b))
    .map((monthKey) => {
      const [year, month] = monthKey.split('-');
      return {
        month: parseInt(month, 10),
        year: parseInt(year, 10),
        label: `${new Date(Date.UTC(parseInt(year, 10), parseInt(month, 10) - 1, 1)).toLocaleString('en-US', {
          month: 'long',
          timeZone: 'UTC',
        })} ${year}`,
      };
    });

  res.json({ months });
}));

module.exports = router;
