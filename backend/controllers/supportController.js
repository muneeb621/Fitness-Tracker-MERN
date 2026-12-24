const SupportTicket = require('../models/SupportTicket');
const asyncHandler = require('../utils/asyncHandler');

// @desc List tickets
// @route GET /api/support
const getTickets = asyncHandler(async (req, res) => {
  const tickets = await SupportTicket.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json(tickets);
});

// @desc Create ticket
// @route POST /api/support
const createTicket = asyncHandler(async (req, res) => {
  const { subject, category, priority, message } = req.body;
  if (!subject || !message) {
    res.status(400);
    throw new Error('Subject and message are required');
  }

  const ticket = await SupportTicket.create({
    user: req.user._id,
    subject,
    category,
    priority,
    message,
    replies: [
      {
        sender: 'support',
        message:
          'Thanks for reaching out to FITTRACK support. Your ticket has been received and a coach will reply within 24 hours. In the meantime, keep training hard.',
      },
    ],
  });

  res.status(201).json(ticket);
});

// @desc Get ticket
// @route GET /api/support/:id
const getTicket = asyncHandler(async (req, res) => {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, user: req.user._id });
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }
  res.json(ticket);
});

// @desc Add reply
// @route POST /api/support/:id/reply
const replyTicket = asyncHandler(async (req, res) => {
  const { message } = req.body;
  if (!message) {
    res.status(400);
    throw new Error('Reply message is required');
  }

  const ticket = await SupportTicket.findOne({ _id: req.params.id, user: req.user._id });
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  ticket.replies.push({ sender: 'user', message });
  if (ticket.status === 'resolved' || ticket.status === 'closed') ticket.status = 'open';
  await ticket.save();
  res.status(201).json(ticket);
});

// @desc Close ticket
// @route PUT /api/support/:id/close
const closeTicket = asyncHandler(async (req, res) => {
  const ticket = await SupportTicket.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { status: 'closed' },
    { returnDocument: 'after' }
  );
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }
  res.json(ticket);
});

module.exports = { getTickets, createTicket, getTicket, replyTicket, closeTicket };
