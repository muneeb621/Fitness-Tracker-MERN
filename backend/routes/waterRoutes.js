const express = require('express');
const router = express.Router();
const { getWater, addWater, deleteWater } = require('../controllers/waterController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.route('/').get(getWater).post(addWater);
router.delete('/:id', deleteWater);

module.exports = router;
