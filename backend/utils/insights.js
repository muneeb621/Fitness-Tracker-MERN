const User = require('../models/User');
const Workout = require('../models/Workout');
const Progress = require('../models/Progress');
const Nutrition = require('../models/Nutrition');
const { detectPatterns } = require('../utils/patternDetection');

/**
 * Generate personalized weekly insights for a user
 * @param {string} userId - User's MongoDB ID
 * @param {number} [patternDays=30] - Days to analyze for patterns
 * @returns {Object} Insights object with text and data
 */
const getWeeklyInsights = async (userId, patternDays = 30) => {
  try {
    const user = await User.findById(userId);
    if (!user) return { error: 'User not found' };

    // Fetch last 7 days of data
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [workouts, progressEntries, nutritionEntries] = await Promise.all([
      Workout.find({ user: userId, date: { $gte: sevenDaysAgo } }).sort({ date: 1 }),
      Progress.find({ user: userId, date: { $gte: sevenDaysAgo } }).sort({ date: 1 }),
      Nutrition.find({ user: userId, date: { $gte: sevenDaysAgo } }).sort({ date: 1 }),
    ]);

    const insights = {
      userName: user.name || 'Athlete',
      period: 'Last 7 days',
      workoutInsights: [],
      nutritionInsights: [],
      progressInsights: [],
      recommendations: [],
    };

    // --- Workout Insights ---
    if (workouts.length > 0) {
      const totalMinutes = workouts.reduce((sum, w) => sum + (w.duration || 0), 0);
      const totalCalories = workouts.reduce((sum, w) => sum + (w.caloriesBurned || 0), 0);
      const types = workouts.map(w => w.type).filter(Boolean);
      const typeCounts = {};
      types.forEach(t => typeCounts[t] = (typeCounts[t] || 0) + 1);

      let mainType = 'training';
      if (typeCounts.strength && typeCounts.strength > typeCounts.cardio) mainType = 'strength';
      else if (typeCounts.cardio && typeCounts.cardio > typeCounts.strength) mainType = 'cardio';

      insights.workoutInsights.push({
        title: 'Workout Summary',
        text: `You completed ${workouts.length} workouts totaling ${totalMinutes} minutes and ~${totalCalories} calories this week. Your primary focus was ${mainType} training.`,
      });

      if (workouts.length >= 3) {
        insights.recommendations.push(`Great consistency! ${workouts.length} workouts in 7 days keeps the streak growing.`);
      }
    } else {
      insights.workoutInsights.push({
        title: 'Keep Going',
        text: 'Try logging a workout this week to see your progress tracked.',
      });
    }

    // --- Nutrition Insights ---
    if (nutritionEntries.length > 0) {
      const totalCalories = nutritionEntries.reduce((sum, n) => sum + (n.calories || 0), 0);
      const totalProtein = nutritionEntries.reduce((sum, n) => sum + (n.protein || 0), 0);
      const totalCarbs = nutritionEntries.reduce((sum, n) => sum + (n.carbs || 0), 0);
      const totalFats = nutritionEntries.reduce((sum, n) => sum + (n.fats || 0), 0);
      const avgMealsPerDay = nutritionEntries.length / 7;

      insights.nutritionInsights.push({
        title: 'Nutrition Overview',
        text: `Average ${avgMealsPerDay.toFixed(1)} meals/day, ~${totalCalories} total calories, ${totalProtein}g protein, ${totalCarbs}g carbs, ${totalFats}g fats.`,
      });

      // Simple macro balance check
      if (totalProtein > 0 && totalCarbs > 0 && totalFats > 0) {
        insights.recommendations.push('Good macro balance! Ensure you\'re hitting your protein goals each day.');
      }
    } else {
      insights.nutritionInsights.push({
        title: 'Add Some Nutrition',
        text: 'Log your meals to get personalized nutrition insights.',
      });
    }

    // --- Progress Insights ---
    if (progressEntries.length > 0) {
      const weights = progressEntries.map(p => p.weight).filter(w => w != null);
      if (weights.length >= 2) {
        const startWeight = weights[0];
        const latestWeight = weights[weights.length - 1];
        const change = latestWeight - startWeight;
        const changeDir = change <= 0 ? 'loss' : 'gain';
        const changePct = (change / startWeight * 100).toFixed(1);

        insights.progressInsights.push({
          title: 'Progress Update',
          text: `Weight changed by ${changePct}% (${change > 0 ? '+' : ''}${change} kg) since start. Keep it up!`,
        });

        // --- Plateau Detection ---
        // If we have at least 4 data points, check for plateau in the last 3 data points
        if (weights.length >= 4) {
          const recentChanges = [];
          for (let i = 1; i < weights.length; i++) {
            recentChanges.push(weights[i] - weights[i-1]);
          }
          
          // Get the last 3 changes
          const lastThreeChanges = recentChanges.slice(-3);
          const hasPlateau = lastThreeChanges.every(c => Math.abs(c) < 0.5);
          
          if (hasPlateau) {
            insights.recommendations.push(
              'Plateau detected! Consider: increasing workout intensity, adjusting calorie intake, or trying new exercise types to restart progress.'
            );
          }
        }
      }
    } else {
      insights.progressInsights.push({
        title: 'Track Progress',
        text: 'Log your first check-in to see progress trends over time.',
      });
    }

    // --- Pattern-Based Recommendations ---
    const patterns = await detectPatterns(userId, patternDays);
    if (patterns.summary && patterns.summary.totalWorkouts >= 3) {
      // Add pattern-based reminder timing suggestion
      const mostActiveDay = patterns.patterns.find(p => p.title.includes('Most Active Day'));
      if (mostActiveDay) {
        const dayMatch = mostActiveDay.text.match(/on (\w+) with/);
        if (dayMatch) {
          const day = dayMatch[1];
          insights.recommendations.push(
            `Consider scheduling your weekly workout reminders for ${day}s, as this is your most active training day.`
          );
        }
      }
      
      // Add consistency-based suggestion
      if (patterns.summary.consistency === 'high') {
        insights.recommendations.push(
          'Excellent consistency! Your average workout gap is under 2 days - maintain this routine for best results.'
        );
      ) else if (patterns.summary.consistency === 'moderate') {
        insights.recommendations.push(
          'Good effort! Try working out every 2-3 days to build a more consistent habit.'
        );
      }
    }

    // --- Combined Recommendations ---
    const uniqueRecs = [...new Set(insights.recommendations)];
    insights.recommendations = uniqueRecs.slice(0, 3); // Top 3

    return insights;
  } catch (error) {
    console.error('Insights generation error:', error.message);
    return { error: 'Failed to generate insights' };
  }
};

module.exports = { getWeeklyInsights };
