const request = require('supertest');
const mongoose = require('mongoose');
const User = require('../models/User');
const Workout = require('../models/Workout');
const Notification = require('../models/Notification');
const generateToken = require('../utils/generateToken');
const app = require('../server');

let server;
let user;
let auth;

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
  await Promise.all([
    User.deleteMany({}),
    Workout.deleteMany({}),
    Notification.deleteMany({}),
  ]);
  user = await User.create({
    name: 'Feature Athlete',
    username: 'featureathlete',
    email: 'features@example.com',
    password: 'password123',
  });
  auth = `Bearer ${generateToken(user._id)}`;
});

const workout = (overrides = {}) => ({
  name: 'Push Day',
  type: 'strength',
  duration: 45,
  caloriesBurned: 300,
  ...overrides,
});

describe('Password policy', () => {
  it('rejects passwords shorter than 8 characters', async () => {
    const res = await request(server).post('/api/auth/register').send({
      name: 'Short Pass',
      username: 'shortpass',
      email: 'short@example.com',
      password: '123456',
      consentGiven: true,
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/8 characters/i);
  });
});

describe('Achievement notifications', () => {
  it('awards the first-workout badge once and notifies the user', async () => {
    const first = await request(server)
      .post('/api/workouts')
      .set('Authorization', auth)
      .send(workout({ name: 'First session' }));
    expect(first.status).toBe(201);

    const second = await request(server)
      .post('/api/workouts')
      .set('Authorization', auth)
      .send(workout({ name: 'Second session' }));
    expect(second.status).toBe(201);

    const badges = await Notification.find({ user: user._id, type: 'achievement' });
    expect(badges).toHaveLength(1);
    expect(badges[0].title).toMatch(/First Rep/);

    const refreshed = await User.findById(user._id);
    expect(refreshed.awardedBadges).toContain('first_workout');
  });

  it('does not create notifications when push notifications are disabled', async () => {
    await User.findByIdAndUpdate(user._id, { 'preferences.pushNotifications': false });

    await request(server)
      .post('/api/workouts')
      .set('Authorization', auth)
      .send(workout())
      .expect(201);

    const count = await Notification.countDocuments({ user: user._id });
    expect(count).toBe(0);
  });
});

describe('Achievements API', () => {
  it('returns badges with earned status and stats', async () => {
    await request(server)
      .post('/api/workouts')
      .set('Authorization', auth)
      .send(workout())
      .expect(201);

    const res = await request(server)
      .get('/api/achievements')
      .set('Authorization', auth)
      .expect(200);

    expect(Array.isArray(res.body.badges)).toBe(true);
    expect(res.body.stats.workouts).toBe(1);
    expect(res.body.badges.find((b) => b.id === 'first_workout').earned).toBe(true);
  });
});
