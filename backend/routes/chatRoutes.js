const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { askGroq } = require('../utils/groqService');

const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_MESSAGES = 12;
const MAX_HISTORY_CONTENT = 4000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 20;

// Simple in-memory per-user limiter so one account cannot burn the AI quota.
const recentRequests = new Map();

const isRateLimited = (userId) => {
  const now = Date.now();
  const key = String(userId);
  const hits = (recentRequests.get(key) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (hits.length >= RATE_LIMIT_MAX) {
    recentRequests.set(key, hits);
    return true;
  }
  hits.push(now);
  recentRequests.set(key, hits);
  return false;
};

/**
 * @desc Send a question to the FITTRACK AI chatbot
 * @route POST /api/chat
 * @access private (logged-in users)
 */
router.post('/', protect, async (req, res) => {
  try {
    const { message, history } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message is required and must be a non-empty string.',
      });
    }

    const text = message.trim();
    if (text.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Message is too long (max ${MAX_MESSAGE_LENGTH} characters).`,
      });
    }

    if (isRateLimited(req.user._id)) {
      return res.status(429).json({
        success: false,
        message: 'You are sending messages too quickly. Please wait a moment and try again.',
      });
    }

    // Only keep user/assistant turns, cap length and drop anything malformed.
    const historyFormatted = (Array.isArray(history) ? history : [])
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
      .slice(-MAX_HISTORY_MESSAGES)
      .map((m) => ({
        role: m.role,
        content: m.content.trim().slice(0, MAX_HISTORY_CONTENT),
      }));

    const result = await askGroq(historyFormatted, text, {
      temperature: 0.7,
      max_tokens: 900,
    });

    if (!result.success) {
      return res.status(502).json({
        success: false,
        message: result.error || 'AI assistant request failed.',
      });
    }

    return res.json({
      success: true,
      response: result.response,
      model: result.model,
    });
  } catch (error) {
    console.error('Chat route error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error.',
    });
  }
});

module.exports = router;
