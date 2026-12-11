const express = require('express');
const router = express.Router();
const {
  getWorkouts,
  getStats,
  getWorkout,
  createWorkout,
  updateWorkout,
  deleteWorkout,
  getExerciseHistory,
} = require('../controllers/workoutController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.route('/').get(getWorkouts).post(createWorkout);
router.get('/stats', getStats);
router.get('/exercise-history', getExerciseHistory);
router.route('/:id').get(getWorkout).put(updateWorkout).delete(deleteWorkout);

module.exports = router;
