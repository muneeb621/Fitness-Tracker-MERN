const express = require('express');
const router = express.Router();
const { getWeeklyInsights } = require('../utils/insights');
const { protect } = require('../middleware/authMiddleware');

router.get('/weekly', protect, async (req, res) => {
  try {
    const insights = await getWeeklyInsights(req.user._id);
    res.json({
      success: true,
      data: insights,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
