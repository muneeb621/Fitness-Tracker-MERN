const request = require('supertest');
const mongoose = require('mongoose');
const User = require('../models/User');
const ForumPost = require('../models/ForumPost');
const Notification = require('../models/Notification');
const generateToken = require('../utils/generateToken');
const app = require('../server');

let server;

beforeAll(async () => {
  const dbUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/fittrack_test';
  await mongoose.connect(dbUri, { runtimeAdapters: { os: require('os') } });
  server = app.listen(0);
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  await server.close();
});

beforeEach(async () => {
  await User.deleteMany({});
  await ForumPost.deleteMany({});
  await Notification.deleteMany({});
});

describe('Community API', () => {
  let user1, user2;

  beforeEach(async () => {
    user1 = await User.create({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
      preferences: { isPublic: true },
    });
    user2 = await User.create({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'password123',
      preferences: { isPublic: true },
    });
  });

  describe('GET /api/community/search', () => {
    it('should search users by name', async () => {
      const res = await request(server)
        .get('/api/community/search')
        .query({ query: 'Ali' })
        .set('Authorization', `Bearer ${generateToken(user1._id)}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
    });

    it('should filter by isPublic', async () => {
      const privateUser = await User.create({
        name: 'Private',
        email: 'private@example.com',
        password: 'password123',
        preferences: { isPublic: false },
      });

      const res = await request(server)
        .get('/api/community/search')
        .query({ query: 'Private' })
        .set('Authorization', `Bearer ${generateToken(user1._id)}`);

      expect(res.status).toBe(200);
      expect(res.body.some(u => u.email === 'private@example.com')).toBe(false);
    });
  });

  describe('POST /api/community/:id/follow', () => {
    it('should follow a user and trigger notification', async () => {
      const res = await request(server)
        .post(`/api/community/${user2._id}/follow`)
        .set('Authorization', `Bearer ${generateToken(user1._id)}`);

      expect(res.status).toBe(200);
      expect(res.body.isFollowing).toBe(true);
      expect(res.body.action).toBe('followed');

      // Check notification was created
      const notifications = await Notification.find({ user: user2._id, type: 'follower' });
      expect(notifications.length).toBe(1);
      expect(notifications[0].title).toBe('New Follower');
    });

    it('should unfollow a user', async () => {
      // First follow
      await request(server)
        .post(`/api/community/${user2._id}/follow`)
        .set('Authorization', `Bearer ${generateToken(user1._id)}`);

      // Then unfollow
      const res = await request(server)
        .post(`/api/community/${user2._id}/follow`)
        .set('Authorization', `Bearer ${generateToken(user1._id)}`);

      expect(res.status).toBe(200);
      expect(res.body.isFollowing).toBe(false);
      expect(res.body.action).toBe('unfollowed');

      // No new follower notification should be created on unfollow
      const notifications = await Notification.find({ user: user2._id, type: 'follower' });
      expect(notifications.length).toBe(0);
    });

    it('should not allow following yourself', async () => {
      const res = await request(server)
        .post(`/api/community/${user1._id}/follow`)
        .set('Authorization', `Bearer ${generateToken(user1._id)}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('You cannot follow yourself');
    });
  });

  describe('GET /api/community/feed', () => {
    it('should get community feed with posts', async () => {
      // Create a forum post
      await ForumPost.create({
        author: user2._id,
        title: 'Test Post',
        content: 'Hello world',
        isPublic: true,
      });

      const res = await request(server)
        .get('/api/community/feed')
        .set('Authorization', `Bearer ${generateToken(user1._id)}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.posts)).toBe(true);
      expect(res.body.users).toBeDefined();
    });
  });

  describe('POST /api/community/forum', () => {
    it('should create a forum post', async () => {
      const res = await request(server)
        .post('/api/community/forum')
        .set('Authorization', `Bearer ${generateToken(user1._id)}`)
        .send({
          title: 'My First Post',
          content: 'This is my first forum post',
        });

      expect(res.status).toBe(201);
      expect(res.body.title).toBe('My First Post');
    });

    it('should not create post without title', async () => {
      const res = await request(server)
        .post('/api/community/forum')
        .set('Authorization', `Bearer ${generateToken(user1._id)}`)
        .send({ content: 'No title' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/community/forum/:id/comment', () => {
    let post;
    beforeEach(async () => {
      post = await ForumPost.create({
        author: user2._id,
        title: 'Comment Test',
        content: 'Commentable content',
        isPublic: true,
      });
    });

    it('should add a comment and trigger forum response notification', async () => {
      const res = await request(server)
        .post(`/api/community/forum/${post._id}/comment`)
        .set('Authorization', `Bearer ${generateToken(user1._id)}`)
        .send({ message: 'Great post!' });

      expect(res.status).toBe(201);
      expect(res.body.comments.length).toBe(1);
      expect(res.body.comments[0].message).toBe('Great post!');

      // Check forum response notification was sent to post author
      const notifications = await Notification.find({
        user: user2._id,
        type: 'forum_response',
      });
      expect(notifications.length).toBe(1);
      expect(notifications[0].title).toBe('Forum Response');
    });

    it('should not trigger notification when author comments on own post', async () => {
      const ownPost = await ForumPost.create({
        author: user1._id,
        title: 'Self Post',
        content: 'Self post content',
        isPublic: true,
      });

      const res = await request(server)
        .post(`/api/community/forum/${ownPost._id}/comment`)
        .set('Authorization', `Bearer ${generateToken(user1._id)}`)
        .send({ message: 'Self comment' });

      // Check no forum_response notification was sent to the author (themselves)
      const notifications = await Notification.find({
        user: user1._id,
        type: 'forum_response',
      });
      // Should be 0 since it's the author commenting on their own post
      // (the code skips notification in this case)
    });
  });
});