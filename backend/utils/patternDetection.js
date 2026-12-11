const Workout = require('../models/Workout');

/**
 * Detect user's workout patterns
 * @param {string} userId - User ID
 * @param {number} days - Lookback period in days (default 30)
 * @returns {Object} Pattern analysis
 */
const detectPatterns = async (userId, days = 30) => {
  const endDate = new Date();
  const startDate = new Date(endDate.getTime() - days * 24 * 60 * 60 * 1000);

  const workouts = await Workout.find({
    user: userId,
    date: { $gte: startDate, $lte: endDate },
  }).sort({ date: 1 });

  if (workouts.length < 3) {
    return { patterns: [], message: 'Not enough data for pattern analysis' };
  }

  const dayOfWeek = (date) => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[date.getDay()];
  };

  // Analyze by day of week
  const byDay = {};
  workouts.forEach((w) => {
    const day = dayOfWeek(new Date(w.date));
    if (!byDay[day]) byDay[day] = [];
    byDay[day].push(w);
  });

  // Find most active day
  const dayCounts = Object.entries(byDay).map(([day, ws]) => ({
    day,
    count: ws.length,
    totalMinutes: ws.reduce((sum, w) => sum + (w.duration || 0), 0),
  }));

  const mostActiveDay = dayCounts.sort((a, b) => b.count - a.count)[0];

  // Analyze by type
  const typeCounts = {};
  workouts.forEach((w) => {
    typeCounts[w.type] = (typeCounts[w.type] || 0) + 1;
  });

  const dominantType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0];

  // Calculate consistency
  const sorted = workouts.sort((a, b) => new Date(a.date) - new Date(b.date));
  const dates = sorted.map((w) => new Date(w.date));
  const dayDiffs = [];
  for (let i = 1; i < dates.length; i++) {
    const diff = Math.round((dates[i] - dates[i - 1]) / (1000 * 60 * 60 * 24));
    dayDiffs.push(diff);
  }

  const avgInterval = dayDiffs.length > 0
    ? dayDiffs.reduce((sum, d) => sum + d, 0) / dayDiffs.length
    : 0;

  const consistency = dayDiffs.every(d => d <= 2) ? 'high' : 
                    dayDiffs.every(d => d <= 4) ? 'moderate' : 'irregular';

  return {
    patterns: [
      {
        title: 'Most Active Day',
        text: `You typically train on ${mostActiveDay.day} with ${mostActiveDay.count} sessions and ${mostActiveDay.totalMinutes} total minutes.`,
      },
      {
        title: 'Dominant Workout Type',
        text: `Your most frequent type is ${mostActiveDay.type ? dominantType[0].toUpperCase() + dominantType.slice(1) : 'mixed training'}.`,
      },
      {
        title: 'Training Consistency',
        text: `Your average gap between workouts is ${avgInterval.toFixed(1)} days. This is ${consistency} consistency.`,
      },
    ],
    summary: {
      totalWorkouts: workouts.length,
      avgInterval,
      consistency,
      dominantType: dominantType ? dominantType[0] : 'mixed',
    },
  };
};

module.exports = { detectPatterns };
