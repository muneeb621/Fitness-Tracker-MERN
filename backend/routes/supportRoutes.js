const express = require('express');
const router = express.Router();
const {
  getTickets,
  createTicket,
  getTicket,
  replyTicket,
  closeTicket,
} = require('../controllers/supportController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.route('/').get(getTickets).post(createTicket);
router.get('/:id', getTicket);
router.post('/:id/reply', replyTicket);
router.put('/:id/close', closeTicket);

module.exports = router;
