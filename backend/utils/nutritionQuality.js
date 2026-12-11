const getQualityFeedback = (score) => {
  if (score >= 80) return 'Excellent balance - hitting your targets consistently';
  if (score >= 60) return 'Good balance - minor adjustments needed';
  if (score >= 40) return 'Needs improvement - consider tracking macros more closely';
  return 'Reset day - focus on hitting your minimum protein goal';
};

const calculateQualityScore = (meal, userGoals) => {
  const { protein, carbs, fats, calories } = meal;
  const goal = userGoals || { protein: 160, carbs: 260, fats: 70 };

  // Calculate macro-derived calories
  const proteinCalories = protein * 4;
  const carbCalories = carbs * 4;
  const fatCalories = fats * 9;
  const totalFromMacros = proteinCalories + carbCalories + fatCalories;

  // Avoid division by zero
  if (totalFromMacros === 0) return { score: 0, proteinPct: '0', carbPct: '0', fatPct: '0', feedback: 'Log a meal to see your score' };

  // Percentage of calories from each macro
  const proteinPct = (proteinCalories / calories) * 100;
  const carbPct = (carbCalories / calories) * 100;
  const fatPct = (fatCalories / calories) * 100;

  // Score how close each macro is to ideal percentages (30% protein, 40% carbs, 30% fats)
  const proteinScore = Math.min(Math.abs(proteinPct - 30), 100) * 0.33;
  const carbScore = Math.min(Math.abs(carbPct - 40), 100) * 0.33;
  const fatScore = Math.min(Math.abs(fatPct - 30), 100) * 0.33;

  const totalScore = Math.round(proteinScore + carbScore + fatScore);
  const feedback = getQualityFeedback(totalScore);

  return {
    score: totalScore,
    proteinPct: proteinPct.toFixed(0),
    carbPct: carbPct.toFixed(0),
    fatPct: fatPct.toFixed(0),
    feedback,
  };
};

module.exports = { calculateQualityScore, getQualityFeedback };
