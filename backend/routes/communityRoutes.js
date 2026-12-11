const express = require('express');
const router = express.Router();
const User = require('../models/User');
const ForumPost = require('../models/ForumPost');
const Notification = require('../models/Notification');
const Workout = require('../models/Workout');
const Progress = require('../models/Progress');
const { protect } = require('../middleware/authMiddleware');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Search users by username/name
// @route   GET /api/community/search?query=...&sort=...
// @access  Private
router.get('/search', protect, async (req, res) => {
  try {
    const { query, sort } = req.query;
    if (!query) {
      return res.status(400).json({ message: 'Search query is required' });
    }

    const safeQuery = escapeRegex(query);
    let filter = {
      $or: [
        { name: { $regex: safeQuery, $options: 'i' } },
        { username: { $regex: safeQuery, $options: 'i' } },
      ],
      'preferences.isPublic': true,
    };

    // If sort is provided, apply it
    let sortOption = { createdAt: -1 }; // default: newest first
    if (sort === 'newest') {
      sortOption = { createdAt: -1 };
    } else if (sort === 'most-active') {
      sortOption = { followers: -1 };
    } else if (sort === 'alphabetical') {
      sortOption = { name: 1 };
    }

    const users = await User.find(filter)
      .select('name username avatar goal followers createdAt')
      .sort(sortOption)
      .limit(20);

    // Add current user's follow status if available
    const userId = req.user._id;
    const usersWithFollowStatus = users.map((user) => {
      const userObj = user.toObject();
      userObj.isFollowing = (userObj.followers || []).some((id) => id.toString() === userId.toString());
      delete userObj.following;
      return userObj;
    });

    res.json(usersWithFollowStatus);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Public profile for a user
// @route   GET /api/community/users/:id
// @access  Private
router.get('/users/:id', protect, async (req, res) => {
  try {
    const target = await User.findById(req.params.id).select(
      'name username avatar goal activityLevel streak followers following preferences.isPublic createdAt'
    );
    if (!target) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isSelf = target._id.toString() === req.user._id.toString();
    const isFollowing = (target.followers || []).some(
      (id) => id.toString() === req.user._id.toString()
    );

    if (!isSelf && target.preferences?.isPublic !== true) {
      return res.status(403).json({ message: 'This profile is private' });
    }

    const [workoutCount, recentWorkouts, progressCount] = await Promise.all([
      Workout.countDocuments({ user: target._id }),
      Workout.find({ user: target._id })
        .sort({ date: -1 })
        .limit(5)
        .select('name type date duration caloriesBurned'),
      Progress.countDocuments({ user: target._id }),
    ]);

    res.json({
      user: {
        _id: target._id,
        name: target.name,
        username: target.username || null,
        avatar: target.avatar,
        goal: target.goal,
        activityLevel: target.activityLevel,
        createdAt: target.createdAt,
        isPublic: target.preferences?.isPublic !== false,
      },
      stats: {
        workouts: workoutCount,
        checkins: progressCount,
        currentStreak: target.streak?.current || 0,
        longestStreak: target.streak?.longest || 0,
        followers: target.followers?.length || 0,
        following: target.following?.length || 0,
      },
      recentWorkouts,
      isFollowing,
      isSelf,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Follow / Unfollow a user
// @route   POST /api/community/:id/follow
// @access  Private
router.post('/:id/follow', protect, async (req, res) => {
  try {
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    const currentUser = req.user;

    if (targetUser._id.toString() === currentUser._id.toString()) {
      return res.status(400).json({ message: 'You cannot follow yourself' });
    }

    // Toggle follow
    if (targetUser.followers.some((id) => id.toString() === currentUser._id.toString())) {
      // Unfollow
      targetUser.followers = targetUser.followers.filter((id) => id.toString() !== currentUser._id.toString());
      currentUser.following = currentUser.following.filter((id) => id.toString() !== targetUser._id.toString());
      await targetUser.save();
      await currentUser.save();

      // Remove the "New Follower" notification created when the follow happened
      await Notification.deleteOne({
        user: targetUser._id,
        type: 'follower',
        relatedUser: currentUser._id,
      });

      return res.json({
        message: 'Follow status updated',
        isFollowing: false,
        action: 'unfollowed',
      });
    } else {
      // Follow
      targetUser.followers.push(currentUser._id);
      currentUser.following.push(targetUser._id);
      await targetUser.save();
      await currentUser.save();

      // Trigger "New Follower" notification
      try {
        await Notification.create({
          user: targetUser._id,
          title: 'New Follower',
          message: `${currentUser.name} started following you`,
          type: 'follower',
          link: `/community/${currentUser._id}`,
          relatedUser: currentUser._id,
        });
      } catch (notifyErr) {
        console.error('Failed to create follower notification:', notifyErr.message);
      }

      return res.json({
        message: 'Followed successfully',
        isFollowing: true,
        action: 'followed',
      });
    }
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Get community feed (public posts from followed users + public users)
// @route   GET /api/community/feed
// @access  Private
router.get('/feed', protect, async (req, res) => {
  try {
    const currentUser = req.user;

    // Get posts from followed users and public users
    const followedUsers = await User.find(
      { _id: { $in: currentUser.following }, 'preferences.isPublic': true },
      'name username avatar preferences.isPublic'
    );
    const publicUsers = await User.find(
      { 'preferences.isPublic': true, _id: { $nin: [...currentUser.following, currentUser._id] } },
      'name username avatar preferences.isPublic'
    );

    // Combine user lists
    const allUsers = [...followedUsers, ...publicUsers].filter(
      (u, idx, arr) => arr.findIndex((x) => x._id.toString() === u._id.toString()) === idx
    );

    // Get forum posts from these users that are public
    const posts = await ForumPost.find({ author: { $in: allUsers.map((u) => u._id) }, isPublic: true })
      .populate('author', 'name username avatar')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ users: allUsers, posts });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Create a forum post
// @route   POST /api/community/forum
// @access  Private
router.post('/forum', protect, async (req, res) => {
  try {
    const { title, content } = req.body;
    if (!title || !content) {
      return res.status(400).json({ message: 'Title and content are required' });
    }

    const post = await ForumPost.create({
      author: req.user._id,
      title,
      content,
      isPublic: req.user.preferences?.isPublic ?? true,
    });

    // Populate author info
    await post.populate('author', 'name username avatar');

    // Trigger "Forum Response" notification - the post author gets notified when someone comments
    // Actually, the post author should be notified of their own post creation as a system note
    // But we notify them that their post was created
    try {
      await Notification.create({
        user: req.user._id,
        title: 'New Post',
        message: `Your forum post "${title}" has been published`,
        type: 'forum_response',
        link: `/community?post=${post._id}`,
        relatedPost: post._id,
      });
    } catch (notifyErr) {
      console.error('Failed to create post notification:', notifyErr.message);
    }

    res.status(201).json(post);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Get forum posts
// @route   GET /api/community/forum
// @access  Private
router.get('/forum', protect, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get posts - public posts from followed users + all public posts
    const posts = await ForumPost.find({ isPublic: true })
      .populate('author', 'name username avatar')
      .populate('comments.author', 'name username')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await ForumPost.countDocuments({ isPublic: true });

    res.json({ posts, total, page: parseInt(page) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Add a comment/reply to a forum post
// @route   POST /api/community/forum/:id/comment
// @access  Private
router.post('/forum/:id/comment', protect, async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ message: 'Comment message is required' });
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    // Add comment
    post.comments.push({
      author: req.user._id,
      message,
    });
    await post.save();
    await post.populate('comments.author', 'name username avatar');

    // Trigger "Forum Response" notification to the post author
    // Only if the comment is from someone other than the author
    if (post.author.toString() !== req.user._id.toString()) {
      try {
        await Notification.create({
          user: post.author._id,
          title: 'Forum Response',
          message: `${req.user.name} commented on your post "${post.title}"`,
          type: 'forum_response',
          link: `/community?post=${post._id}`,
          relatedPost: post._id,
        });
      } catch (notifyErr) {
        console.error('Failed to create forum response notification:', notifyErr.message);
      }
    }

    res.status(201).json(post);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;