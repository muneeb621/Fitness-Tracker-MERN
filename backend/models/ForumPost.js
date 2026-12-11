const mongoose = require('mongoose');

const forumPostSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, required: true, trim: true },
    // Privacy: if author isPrivate, only followers can see
    isPublic: { type: Boolean, default: true },
    // Engagement
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    comments: [
      {
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        message: { type: String, required: true, trim: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    // Track who has been notified about this post
    notifiedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

forumPostSchema.index({ author: 1, createdAt: -1 });
forumPostSchema.index({ isPublic: 1, createdAt: -1 });

module.exports = mongoose.model('ForumPost', forumPostSchema);