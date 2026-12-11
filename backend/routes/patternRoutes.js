const express = require('express');
const router = express.Router();
const { detectPatterns } = require('../utils/patternDetection');
const { protect } = require('../middleware/authMiddleware');

router.get('/patterns', protect, async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 30;
    const patterns = await detectPatterns(req.user._id, days);
    res.json({
      success: true,
      data: patterns,
      period: `${days} days`,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
