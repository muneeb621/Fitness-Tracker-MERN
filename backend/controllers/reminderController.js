const Reminder = require('../models/Reminder');
const asyncHandler = require('../utils/asyncHandler');

// @desc List reminders
// @route GET /api/reminders
const getReminders = asyncHandler(async (req, res) => {
  const reminders = await Reminder.find({ user: req.user._id }).sort({ time: 1 });
  res.json(reminders);
});

// @desc Create reminder
// @route POST /api/reminders
const createReminder = asyncHandler(async (req, res) => {
  const { title, time, days, type, note, enabled } = req.body;
  if (!title || !time) {
    res.status(400);
    throw new Error('Title and time are required');
  }
  const reminder = await Reminder.create({
    user: req.user._id,
    title,
    time,
    days: Array.isArray(days) && days.length ? days : [0, 1, 2, 3, 4, 5, 6],
    type,
    note,
    enabled: enabled !== undefined ? enabled : true,
  });
  res.status(201).json(reminder);
});

// @desc Update reminder
// @route PUT /api/reminders/:id
const updateReminder = asyncHandler(async (req, res) => {
  const reminder = await Reminder.findOne({ _id: req.params.id, user: req.user._id });
  if (!reminder) {
    res.status(404);
    throw new Error('Reminder not found');
  }
  ['title', 'time', 'days', 'type', 'note', 'enabled'].forEach((f) => {
    if (req.body[f] !== undefined) reminder[f] = req.body[f];
  });
  await reminder.save();
  res.json(reminder);
});

// @desc Toggle reminder
// @route PATCH /api/reminders/:id/toggle
const toggleReminder = asyncHandler(async (req, res) => {
  const reminder = await Reminder.findOne({ _id: req.params.id, user: req.user._id });
  if (!reminder) {
    res.status(404);
    throw new Error('Reminder not found');
  }
  reminder.enabled = !reminder.enabled;
  await reminder.save();
  res.json(reminder);
});

// @desc Delete reminder
// @route DELETE /api/reminders/:id
const deleteReminder = asyncHandler(async (req, res) => {
  const reminder = await Reminder.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!reminder) {
    res.status(404);
    throw new Error('Reminder not found');
  }
  res.json({ message: 'Reminder deleted', id: req.params.id });
});

module.exports = { getReminders, createReminder, updateReminder, toggleReminder, deleteReminder };
