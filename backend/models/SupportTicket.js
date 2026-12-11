const mongoose = require('mongoose');

const replySchema = new mongoose.Schema(
  {
    sender: { type: String, enum: ['user', 'support'], required: true },
    message: { type: String, required: true, maxlength: 2000 },
  },
  { timestamps: true }
);

const supportTicketSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subject: { type: String, required: [true, 'Subject is required'], trim: true, maxlength: 120 },
    category: {
      type: String,
      enum: ['account', 'billing', 'technical', 'feature-request', 'other'],
      default: 'other',
    },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: ['open', 'in-progress', 'resolved', 'closed'], default: 'open' },
    message: { type: String, required: [true, 'Message is required'], maxlength: 2000 },
    replies: { type: [replySchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SupportTicket', supportTicketSchema);
