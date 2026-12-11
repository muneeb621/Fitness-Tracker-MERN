const asyncHandler = require('../utils/asyncHandler');
const { computeAchievements } = require('../utils/achievements');

// @desc Achievements, badges and personal records
// @route GET /api/achievements
const getAchievements = asyncHandler(async (req, res) => {
  const { workouts, metrics, badges } = await computeAchievements(req.user._id);

  // Personal records: heaviest lift per exercise
  const prMap = new Map();
  workouts.forEach((workout) => {
    (workout.exercises || []).forEach((exercise) => {
      const name = (exercise.name || '').trim();
      if (!name) return;
      const weight = Number(exercise.weight) || 0;
      const reps = Number(exercise.reps) || 0;
      if (weight <= 0 && reps <= 0) return;

      const current = prMap.get(name.toLowerCase());
      const isBetter =
        !current ||
        weight > current.weight ||
        (weight === current.weight && reps > current.reps);

      if (isBetter) {
        prMap.set(name.toLowerCase(), {
          exercise: name,
          weight,
          reps,
          date: workout.date,
          workout: workout.name,
        });
      }
    });
  });

  const prs = Array.from(prMap.values()).sort((a, b) => b.weight - a.weight);

  res.json({
    badges,
    prs,
    stats: {
      ...metrics,
      earnedBadges: badges.filter((b) => b.earned).length,
      totalBadges: badges.length,
    },
  });
});

module.exports = { getAchievements };
