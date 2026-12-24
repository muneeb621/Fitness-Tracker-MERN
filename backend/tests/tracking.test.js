const request = require('supertest');
const mongoose = require('mongoose');
const User = require('../models/User');
const Workout = require('../models/Workout');
const Nutrition = require('../models/Nutrition');
const Progress = require('../models/Progress');
const WorkoutRoutine = require('../models/WorkoutRoutine');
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
    Nutrition.deleteMany({}),
    Progress.deleteMany({}),
    WorkoutRoutine.deleteMany({}),
    Notification.deleteMany({}),
  ]);
  user = await User.create({
    name: 'Test Athlete',
    username: 'testathlete',
    email: 'athlete@example.com',
    password: 'password123',
  });
  auth = `Bearer ${generateToken(user._id)}`;
});

describe('Workouts API', () => {
  const workoutPayload = {
    name: 'Push Day',
    type: 'strength',
    duration: 60,
    caloriesBurned: 420,
    intensity: 'high',
    tags: ['Push', 'Upper Body', 'push'],
    exercises: [
      { name: 'Bench Press', sets: 4, reps: 8, weight: 80 },
      { name: 'Bench Press', sets: 1, reps: 5, weight: 90 },
      { name: 'Overhead Press', sets: 3, reps: 10, weight: 40 },
    ],
  };

  it('creates a workout and normalizes tags', async () => {
    const res = await request(server).post('/api/workouts').set('Authorization', auth).send(workoutPayload);

    expect(res.status).toBe(201);
    expect(res.body.tags).toEqual(['push', 'upper body']);
    expect(res.body.exercises).toHaveLength(3);
  });

  it('rejects a workout without a name or duration', async () => {
    const res = await request(server)
      .post('/api/workouts')
      .set('Authorization', auth)
      .send({ type: 'cardio' });

    expect(res.status).toBe(400);
  });

  it('filters workouts by tag and searches by name', async () => {
    await request(server).post('/api/workouts').set('Authorization', auth).send(workoutPayload);
    await request(server)
      .post('/api/workouts')
      .set('Authorization', auth)
      .send({ name: 'Easy Run', type: 'cardio', duration: 30, tags: ['cardio'] });

    const byTag = await request(server).get('/api/workouts?tag=push').set('Authorization', auth);
    expect(byTag.status).toBe(200);
    expect(byTag.body.workouts).toHaveLength(1);
    expect(byTag.body.workouts[0].name).toBe('Push Day');

    const bySearch = await request(server).get('/api/workouts?search=run').set('Authorization', auth);
    expect(bySearch.status).toBe(200);
    expect(bySearch.body.workouts).toHaveLength(1);
    expect(bySearch.body.workouts[0].name).toBe('Easy Run');
  });

  it('returns per-exercise history with best sets', async () => {
    await request(server).post('/api/workouts').set('Authorization', auth).send(workoutPayload);

    const list = await request(server)
      .get('/api/workouts/exercise-history')
      .set('Authorization', auth);
    expect(list.status).toBe(200);
    const bench = list.body.exercises.find((item) => item.exercise === 'Bench Press');
    expect(bench).toBeDefined();
    expect(bench.bestWeight).toBe(90);

    const detail = await request(server)
      .get('/api/workouts/exercise-history')
      .query({ name: 'Bench Press' })
      .set('Authorization', auth);
    expect(detail.status).toBe(200);
    expect(detail.body.series.length).toBeGreaterThan(0);
    expect(detail.body.series[0].weight).toBe(90);
  });

  it('scopes workouts to the authenticated user', async () => {
    await request(server).post('/api/workouts').set('Authorization', auth).send(workoutPayload);

    const other = await User.create({
      name: 'Other',
      username: 'otheruser',
      email: 'other@example.com',
      password: 'password123',
    });
    const otherAuth = `Bearer ${generateToken(other._id)}`;

    const res = await request(server).get('/api/workouts').set('Authorization', otherAuth);
    expect(res.status).toBe(200);
    expect(res.body.workouts).toHaveLength(0);
  });
});

describe('Nutrition API', () => {
  it('logs a meal and returns the daily macro summary', async () => {
    const created = await request(server)
      .post('/api/nutrition')
      .set('Authorization', auth)
      .send({
        name: 'Grilled Chicken & Rice',
        mealType: 'lunch',
        date: new Date().toISOString(),
        calories: 620,
        protein: 48,
        carbs: 70,
        fats: 14,
      });

    expect(created.status).toBe(201);

    const res = await request(server).get('/api/nutrition').set('Authorization', auth);
    expect(res.status).toBe(200);
    expect(res.body.summary.calories).toBe(620);
    expect(res.body.summary.protein).toBe(48);
    expect(res.body.summary.meals).toBe(1);
  });

  it('searches and filters meal history', async () => {
    await request(server).post('/api/nutrition').set('Authorization', auth).send({
      name: 'Chicken Salad',
      mealType: 'lunch',
      calories: 400,
      protein: 40,
    });
    await request(server).post('/api/nutrition').set('Authorization', auth).send({
      name: 'Oatmeal',
      mealType: 'breakfast',
      calories: 350,
      protein: 12,
    });

    const search = await request(server)
      .get('/api/nutrition/history')
      .query({ search: 'chicken' })
      .set('Authorization', auth);
    expect(search.status).toBe(200);
    expect(search.body.entries).toHaveLength(1);
    expect(search.body.entries[0].name).toBe('Chicken Salad');
    expect(search.body.totals.calories).toBe(400);

    const byType = await request(server)
      .get('/api/nutrition/history')
      .query({ mealType: 'breakfast' })
      .set('Authorization', auth);
    expect(byType.body.entries).toHaveLength(1);
    expect(byType.body.entries[0].name).toBe('Oatmeal');
  });

  it('rejects a meal without calories', async () => {
    const res = await request(server)
      .post('/api/nutrition')
      .set('Authorization', auth)
      .send({ name: 'Mystery Meal' });

    expect(res.status).toBe(400);
  });
});

describe('Progress API', () => {
  it('stores performance metrics and returns them in the summary', async () => {
    const created = await request(server)
      .post('/api/progress')
      .set('Authorization', auth)
      .send({
        date: new Date().toISOString(),
        restingHeartRate: 58,
        vo2Max: 47.5,
        runTime5k: 24.5,
        benchPress: 90,
        squat: 130,
        deadlift: 160,
      });

    expect(created.status).toBe(201);
    expect(created.body.runTime5k).toBe(24.5);
    expect(created.body.deadlift).toBe(160);

    const summary = await request(server).get('/api/progress/summary').set('Authorization', auth);
    expect(summary.status).toBe(200);
    expect(summary.body.performance.restingHeartRate).toBe(58);
    expect(summary.body.performance.benchPress).toBe(90);
    expect(summary.body.performance.vo2Max).toBe(47.5);
  });

  it('rejects a check-in with no measurements', async () => {
    const res = await request(server)
      .post('/api/progress')
      .set('Authorization', auth)
      .send({ notes: 'Nothing recorded' });

    expect(res.status).toBe(400);
  });
});

describe('Routines API', () => {
  const routinePayload = {
    name: 'Upper Body Push',
    type: 'strength',
    tags: ['Push', 'upper'],
    exercises: [
      { name: 'Bench Press', sets: 4, reps: 8, weight: 80 },
      { name: 'Overhead Press', sets: 3, reps: 10, weight: 40 },
    ],
  };

  it('creates, lists, updates and deletes a routine', async () => {
    const created = await request(server)
      .post('/api/routines')
      .set('Authorization', auth)
      .send(routinePayload);
    expect(created.status).toBe(201);
    expect(created.body.tags).toEqual(['push', 'upper']);
    expect(created.body.exercises).toHaveLength(2);

    const list = await request(server).get('/api/routines').set('Authorization', auth);
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);

    const updated = await request(server)
      .put(`/api/routines/${created.body._id}`)
      .set('Authorization', auth)
      .send({ name: 'Push A', exercises: [{ name: 'Incline Press', sets: 3, reps: 12, weight: 60 }] });
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe('Push A');
    expect(updated.body.exercises).toHaveLength(1);

    const removed = await request(server)
      .delete(`/api/routines/${created.body._id}`)
      .set('Authorization', auth);
    expect(removed.status).toBe(200);

    const after = await request(server).get('/api/routines').set('Authorization', auth);
    expect(after.body).toHaveLength(0);
  });

  it('rejects a routine without a name', async () => {
    const res = await request(server)
      .post('/api/routines')
      .set('Authorization', auth)
      .send({ exercises: [] });
    expect(res.status).toBe(400);
  });
});
