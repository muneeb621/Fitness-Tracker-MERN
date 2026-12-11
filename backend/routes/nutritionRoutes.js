const express = require('express');
const router = express.Router();
const {
  getNutrition,
  getTrend,
  getHistory,
  createMeal,
  updateMeal,
  deleteMeal,
} = require('../controllers/nutritionController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.route('/').get(getNutrition).post(createMeal);
router.get('/trend', getTrend);
router.get('/history', getHistory);
router.route('/:id').put(updateMeal).delete(deleteMeal);

module.exports = router;
