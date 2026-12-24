#!/usr/bin/env node
/**
 * FITTRACK end-to-end smoke test.
 *
 * Boots the real Express app against a temporary MongoDB database, exercises every
 * major API area over HTTP, checks the background jobs and verifies that access and
 * error logs are written. The database is dropped and generated files are removed
 * at the end, so it is safe to run repeatedly.
 *
 * Usage: npm run test:e2e
 */

process.env.NODE_ENV = 'development';
process.env.MONGO_URI =
  process.env.E2E_MONGO_URI || 'mongodb://127.0.0.1:27017/fittrack_e2e';
process.env.JWT_SECRET = process.env.E2E_JWT_SECRET || 'e2e-jwt-secret';
process.env.OTP_SECRET = process.env.E2E_OTP_SECRET || 'e2e-otp-secret';
process.env.SMTP_HOST = '';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';
process.env.LOG_TO_FILE = 'true';
process.env.ENABLE_BACKUPS = 'false';
process.env.PORT = '0';

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const app = require('../server');
const { exportData } = require('../utils/backup');
const { tick } = require('../utils/reminderScheduler');

const results = [];
let baseUrl = '';
let server = null;
let avatarFile = null;
let backupPath = null;
const runId = Date.now().toString(36);

const section = (title) => console.log(`\n${title}`);
const check = (name, ok, detail = '') => {
  const passed = Boolean(ok);
  results.push({ name, passed, detail });
  console.log(`  ${passed ? 'PASS' : 'FAIL'}  ${name}${passed ? '' : `  <-- ${detail}`}`);
  return passed;
};
const expectStatus = (name, response, expected) => {
  check(
    name,
    response.status === expected,
    `expected ${expected}, got ${response.status}${
      response.data && response.data.message ? ` (${response.data.message})` : ''
    }`
  );
  return response.data;
};

const api = async (method, url, options = {}) => {
  const { token, body } = options;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  try {
    const response = await fetch(`${baseUrl}${url}`, { method, headers, body: payload });
    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json()
      : await response.text();
    return { status: response.status, data, headers: response.headers };
  } catch (error) {
    return { status: 0, data: { message: error.message }, headers: new Headers() };
  }
};

const isoDay = (date = new Date()) => date.toISOString().slice(0, 10);
const addDaysISO = (days) => isoDay(new Date(Date.now() + days * 86400000));
const pad = (value) => String(value).padStart(2, '0');
const same = (value, expected) => JSON.stringify(value) === JSON.stringify(expected);

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();

  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const now = new Date();
  const today = isoDay(now);
  const currentMonth = now.getUTCMonth() + 1;
  const currentYear = now.getUTCFullYear();

  section('Health, static build & security');
  const health = await api('GET', `/api/health?e2e=${runId}`);
  const healthBody = expectStatus('GET /api/health', health, 200);
  check('health payload reports ok', healthBody.status === 'ok');

  const home = await api('GET', '/');
  check(
    'built frontend is served at /',
    home.status === 200 && String(home.data).toLowerCase().includes('fittrack'),
    `status ${home.status}`
  );

  const unauth = await api('GET', '/api/workouts');
  expectStatus('protected route rejects anonymous access', unauth, 401);

  const badToken = await api('GET', '/api/auth/me', { token: 'not-a-real-token' });
  expectStatus('invalid token is rejected', badToken, 401);

  section('Authentication, OTP & profile');
  const register = await api('POST', '/api/auth/register', {
    body: {
      name: 'E2E Athlete',
      username: 'e2euser',
      email: 'e2e@example.com',
      password: 'password123',
      goal: 'maintain',
      consentGiven: true,
    },
  });
  const registration = expectStatus('POST /api/auth/register', register, 201);
  check('registration requires email verification', registration.requiresVerification === true);
  check('development OTP code returned', /^\d{6}$/.test(registration.devCode || ''), 'no devCode');

  const blocked = await api('POST', '/api/auth/login', {
    body: { identifier: 'e2euser', password: 'password123' },
  });
  expectStatus('login blocked before verification', blocked, 403);
  check('unverified login returns EMAIL_NOT_VERIFIED', blocked.data.code === 'EMAIL_NOT_VERIFIED');

  const verify = await api('POST', '/api/auth/verify-otp', {
    body: { email: 'e2e@example.com', otp: registration.devCode },
  });
  const verified = expectStatus('POST /api/auth/verify-otp', verify, 200);
  check('verification returns a JWT', Boolean(verified.token));
  let token = verified.token;

  const loginByUsername = await api('POST', '/api/auth/login', {
    body: { identifier: 'e2euser', password: 'password123' },
  });
  const usernameLogin = expectStatus('login with username', loginByUsername, 200);
  check('username login returns the user', usernameLogin.user?.username === 'e2euser');
  token = usernameLogin.token || token;

  const me = await api('GET', '/api/auth/me', { token });
  const meBody = expectStatus('GET /api/auth/me', me, 200);
  check('current user is verified', meBody.user?.emailVerified === true);

  const profile = await api('PUT', '/api/auth/profile', {
    token,
    body: { name: 'E2E Athlete Updated', username: 'e2euser2' },
  });
  const profileBody = expectStatus('PUT /api/auth/profile', profile, 200);
  check('username update applied', profileBody.user?.username === 'e2euser2');

  const oldUsernameLogin = await api('POST', '/api/auth/login', {
    body: { identifier: 'e2euser', password: 'password123' },
  });
  expectStatus('old username no longer works', oldUsernameLogin, 401);

  const newUsernameLogin = await api('POST', '/api/auth/login', {
    body: { identifier: 'e2euser2', password: 'password123' },
  });
  const newLogin = expectStatus('new username works', newUsernameLogin, 200);
  token = newLogin.token || token;

  const passwordChange = await api('PUT', '/api/auth/password', {
    token,
    body: { currentPassword: 'password123', newPassword: 'newpassword123' },
  });
  expectStatus('PUT /api/auth/password', passwordChange, 200);

  const loginNewPassword = await api('POST', '/api/auth/login', {
    body: { identifier: 'e2euser2', password: 'newpassword123' },
  });
  const newPasswordLogin = expectStatus('login with new password', loginNewPassword, 200);
  token = newPasswordLogin.token || token;

  const shortPassword = await api('POST', '/api/auth/register', {
    body: {
      name: 'Short Password',
      username: 'shortpass',
      email: 'short@example.com',
      password: 'short1',
      consentGiven: true,
    },
  });
  expectStatus('short password rejected', shortPassword, 400);

  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZlS8AAAAASUVORK5CYII=',
    'base64'
  );
  const avatarForm = new FormData();
  avatarForm.append('avatar', new Blob([png], { type: 'image/png' }), 'avatar.png');
  const avatarUpload = await api('POST', '/api/auth/avatar', { token, body: avatarForm });
  const avatarBody = expectStatus('POST /api/auth/avatar', avatarUpload, 200);
  const avatarUrl = avatarBody.user?.avatar;
  check('avatar URL stored', Boolean(avatarUrl && avatarUrl.startsWith('/uploads/')));
  if (avatarUrl) {
    avatarFile = path.join(__dirname, '..', 'uploads', path.basename(avatarUrl));
    const avatarFetch = await api('GET', avatarUrl);
    check('uploaded avatar is served statically', avatarFetch.status === 200, `status ${avatarFetch.status}`);
  }

  // Second account used for community, forum and account-deletion checks.
  const registerSecond = await api('POST', '/api/auth/register', {
    body: {
      name: 'E2E Second',
      username: 'e2esecond',
      email: 'e2e.second@example.com',
      password: 'password123',
      consentGiven: true,
    },
  });
  const secondRegistration = expectStatus('register second user', registerSecond, 201);
  const verifySecond = await api('POST', '/api/auth/verify-otp', {
    body: { email: 'e2e.second@example.com', otp: secondRegistration.devCode },
  });
  const secondVerified = expectStatus('verify second user', verifySecond, 200);
  const token2 = secondVerified.token;
  check('second user token issued', Boolean(token2));

  section('Workouts, tags, search & exercise history');
  const mainWorkout = await api('POST', '/api/workouts', {
    token,
    body: {
      name: 'E2E Push Day',
      type: 'strength',
      date: now.toISOString(),
      duration: 60,
      caloriesBurned: 400,
      intensity: 'high',
      tags: ['Push', 'Upper Body', 'push'],
      exercises: [
        { name: 'Bench Press', sets: 4, reps: 8, weight: 80 },
        { name: 'Bench Press', sets: 1, reps: 5, weight: 90 },
        { name: 'Overhead Press', sets: 3, reps: 10, weight: 40 },
      ],
    },
  });
  const workout = expectStatus('POST /api/workouts', mainWorkout, 201);
  check('tags normalized and de-duplicated', same(workout.tags, ['push', 'upper body']));
  check('exercises saved', workout.exercises?.length === 3);

  const tempWorkout = await api('POST', '/api/workouts', {
    token,
    body: { name: 'E2E Temp Run', type: 'cardio', date: now.toISOString(), duration: 20, tags: ['temp'] },
  });
  const temp = expectStatus('create temporary workout', tempWorkout, 201);
  if (temp?._id) {
    const removeTemp = await api('DELETE', `/api/workouts/${temp._id}`, { token });
    expectStatus('DELETE /api/workouts/:id', removeTemp, 200);
  }

  const byTag = await api('GET', '/api/workouts?tag=push', { token });
  const byTagBody = expectStatus('filter workouts by tag', byTag, 200);
  check('tag filter returns exactly one workout', byTagBody.workouts?.length === 1);

  const bySearch = await api('GET', '/api/workouts?search=Push', { token });
  const bySearchBody = expectStatus('search workouts by name', bySearch, 200);
  check('search finds the workout', bySearchBody.workouts?.length === 1);

  const stats = await api('GET', '/api/workouts/stats', { token });
  const statsBody = expectStatus('GET /api/workouts/stats', stats, 200);
  check('stats count one workout', statsBody.totalWorkouts === 1);

  const historyList = await api('GET', '/api/workouts/exercise-history', { token });
  const historyBody = expectStatus('GET exercise history list', historyList, 200);
  const bench = (historyBody.exercises || []).find((item) => item.exercise === 'Bench Press');
  check('exercise list includes Bench Press', Boolean(bench));
  check('best bench weight is 90 kg', bench?.bestWeight === 90);

  const historyDetail = await api('GET', '/api/workouts/exercise-history?name=Bench%20Press', { token });
  const historyDetailBody = expectStatus('GET exercise history detail', historyDetail, 200);
  check('progression series returned', historyDetailBody.series?.length > 0);

  if (workout?._id) {
    const updateWorkout = await api('PUT', `/api/workouts/${workout._id}`, {
      token,
      body: { duration: 70, tags: ['push', 'strength'] },
    });
    const updatedWorkout = expectStatus('PUT /api/workouts/:id', updateWorkout, 200);
    check('workout duration updated', updatedWorkout.duration === 70);
    check('workout tags updated', same(updatedWorkout.tags, ['push', 'strength']));
  }

  section('Reusable workout routines');
  const routineCreate = await api('POST', '/api/routines', {
    token,
    body: {
      name: 'E2E Upper Push',
      type: 'strength',
      tags: ['Push', 'upper'],
      notes: 'E2E routine',
      exercises: [
        { name: 'Bench Press', sets: 4, reps: 8, weight: 80 },
        { name: 'Overhead Press', sets: 3, reps: 10, weight: 40 },
      ],
    },
  });
  const routine = expectStatus('POST /api/routines', routineCreate, 201);
  check('routine tags normalized', same(routine.tags, ['push', 'upper']));
  check('routine exercises saved', routine.exercises?.length === 2);

  const routineList = await api('GET', '/api/routines', { token });
  const routines = expectStatus('GET /api/routines', routineList, 200);
  check('routine list contains one routine', routines.length === 1);

  if (routine?._id) {
    const routineUpdate = await api('PUT', `/api/routines/${routine._id}`, {
      token,
      body: { name: 'E2E Push A', exercises: [{ name: 'Incline Press', sets: 3, reps: 12, weight: 60 }] },
    });
    const updatedRoutine = expectStatus('PUT /api/routines/:id', routineUpdate, 200);
    check('routine name updated', updatedRoutine.name === 'E2E Push A');
    check('routine exercises replaced', updatedRoutine.exercises?.length === 1);
  }

  section('Nutrition & water tracking');
  const mealCreate = await api('POST', '/api/nutrition', {
    token,
    body: {
      name: 'E2E Chicken Bowl',
      mealType: 'lunch',
      date: now.toISOString(),
      calories: 620,
      protein: 48,
      carbs: 70,
      fats: 14,
    },
  });
  expectStatus('POST /api/nutrition', mealCreate, 201);

  const dayNutrition = await api('GET', `/api/nutrition?date=${today}`, { token });
  const dayBody = expectStatus('GET /api/nutrition', dayNutrition, 200);
  check('daily calories summarized', dayBody.summary?.calories === 620);
  check('daily meals counted', dayBody.summary?.meals === 1);

  const history = await api('GET', '/api/nutrition/history?search=chicken', { token });
  const historyData = expectStatus('GET /api/nutrition/history (search)', history, 200);
  check('meal history search matches', historyData.entries?.length === 1);
  check('meal history totals calories', historyData.totals?.calories === 620);

  const historyType = await api('GET', '/api/nutrition/history?mealType=lunch', { token });
  const historyTypeData = expectStatus('GET /api/nutrition/history (filter)', historyType, 200);
  check('meal type filter matches', historyTypeData.entries?.length === 1);

  const trend = await api('GET', '/api/nutrition/trend', { token });
  const trendBody = expectStatus('GET /api/nutrition/trend', trend, 200);
  check('nutrition trend has 7 days', trendBody.days?.length === 7);

  const waterAdd = await api('POST', '/api/water', { token, body: { amount: 500, date: now.toISOString() } });
  const waterBody = expectStatus('POST /api/water', waterAdd, 201);
  check('water total updated', waterBody.total === 500);

  const waterGet = await api('GET', `/api/water?date=${today}`, { token });
  const waterGetBody = expectStatus('GET /api/water', waterGet, 200);
  check('water day summary total', waterGetBody.total === 500);

  section('Progress, performance metrics & achievements');
  const olderProgress = await api('POST', '/api/progress', {
    token,
    body: {
      date: addDaysISO(-10),
      weight: 84,
      bodyFat: 20,
      benchPress: 85,
      squat: 125,
      deadlift: 155,
      restingHeartRate: 60,
      vo2Max: 46.5,
      runTime5k: 25.5,
    },
  });
  expectStatus('create older progress check-in', olderProgress, 201);

  const latestProgress = await api('POST', '/api/progress', {
    token,
    body: {
      date: now.toISOString(),
      weight: 82.5,
      bodyFat: 19.1,
      benchPress: 90,
      squat: 130,
      deadlift: 160,
      restingHeartRate: 58,
      vo2Max: 47.5,
      runTime5k: 24.5,
    },
  });
  expectStatus('create latest progress check-in', latestProgress, 201);

  const progressSummary = await api('GET', '/api/progress/summary', { token });
  const progressBody = expectStatus('GET /api/progress/summary', progressSummary, 200);
  check('latest weight returned', progressBody.latest?.weight === 82.5);
  check('weight change calculated', progressBody.change?.weight === -1.5);
  check('performance bench press latest', progressBody.performance?.benchPress === 90);
  check('performance VO2 max latest', progressBody.performance?.vo2Max === 47.5);
  check('weight chart has two points', progressBody.chart?.length === 2);

  const achievements = await api('GET', '/api/achievements', { token });
  const achievementsBody = expectStatus('GET /api/achievements', achievements, 200);
  check('badge collection returned', achievementsBody.badges?.length > 0);
  const benchPr = (achievementsBody.prs || []).find((pr) => pr.exercise === 'Bench Press');
  check('personal record for Bench Press is 90 kg', benchPr?.weight === 90);
  check('achievement stats count one workout', achievementsBody.stats?.workouts === 1);

  section('Reports');
  const monthly = await api(
    'GET',
    `/api/reports/monthly?month=${currentMonth}&year=${currentYear}`,
    { token }
  );
  const monthlyBody = expectStatus('GET /api/reports/monthly', monthly, 200);
  check('monthly report counts the workout', monthlyBody.summaries?.totalWorkouts === 1);
  check('monthly report sums nutrition calories', monthlyBody.summaries?.totalNutritionCalories === 620);

  const available = await api('GET', '/api/reports/available-months', { token });
  const availableBody = expectStatus('GET /api/reports/available-months', available, 200);
  check(
    'available months includes current month',
    (availableBody.months || []).some(
      (item) => item.month === currentMonth && item.year === currentYear
    )
  );

  const range = await api(
    'GET',
    `/api/reports/range?from=${addDaysISO(-10)}&to=${today}`,
    { token }
  );
  const rangeBody = expectStatus('GET /api/reports/range', range, 200);
  check('custom range report counts the workout', rangeBody.summaries?.totalWorkouts === 1);

  const invalidMonth = await api('GET', '/api/reports/monthly?month=13&year=2026', { token });
  expectStatus('invalid report month rejected', invalidMonth, 400);

  section('Insights & patterns');
  const weeklyInsights = await api('GET', '/api/insights/weekly', { token });
  const weeklyBody = expectStatus('GET /api/insights/weekly', weeklyInsights, 200);
  check(
    'weekly insights returned',
    weeklyBody.success === true && Array.isArray(weeklyBody.data?.workoutInsights)
  );
  const patternsRes = await api('GET', '/api/insights/patterns?days=30', { token });
  const patternsBody = expectStatus('GET /api/insights/patterns', patternsRes, 200);
  check(
    'workout patterns returned',
    patternsBody.success === true && Array.isArray(patternsBody.data?.patterns)
  );

  section('Reminders & notifications');
  // Compute the current minute right before creating the reminder so a minute
  // rollover during earlier tests cannot make the reminder miss its tick.
  const reminderNow = new Date();
  const reminderTime = `${pad(reminderNow.getHours())}:${pad(reminderNow.getMinutes())}`;
  const reminderCreate = await api('POST', '/api/reminders', {
    token,
    body: {
      title: `E2E Reminder ${runId}`,
      time: reminderTime,
      days: [reminderNow.getDay()],
      type: 'workout',
      note: 'Time to move',
    },
  });
  const reminder = expectStatus('POST /api/reminders', reminderCreate, 201);

  const reminders = await api('GET', '/api/reminders', { token });
  const reminderList = expectStatus('GET /api/reminders', reminders, 200);
  check('reminder list contains the reminder', reminderList.length === 1);

  if (reminder?._id) {
    const toggleOff = await api('PATCH', `/api/reminders/${reminder._id}/toggle`, { token });
    const toggledOff = expectStatus('PATCH /api/reminders/:id/toggle (off)', toggleOff, 200);
    check('reminder toggled off', toggledOff.enabled === false);

    const toggleOn = await api('PATCH', `/api/reminders/${reminder._id}/toggle`, { token });
    const toggledOn = expectStatus('PATCH /api/reminders/:id/toggle (on)', toggleOn, 200);
    check('reminder toggled on', toggledOn.enabled === true);

    await tick();

    const notifications = await api('GET', '/api/notifications?limit=50', { token });
    const notificationsBody = expectStatus('GET /api/notifications', notifications, 200);
    check(
      'reminder scheduler created a notification',
      (notificationsBody.notifications || []).some((item) => item.title === `E2E Reminder ${runId}`)
    );
    check('unread notification count is positive', notificationsBody.unread > 0);

    const removeReminder = await api('DELETE', `/api/reminders/${reminder._id}`, { token });
    expectStatus('DELETE /api/reminders/:id', removeReminder, 200);
    const afterReminder = await api('GET', '/api/reminders', { token });
    const afterReminderBody = expectStatus('GET /api/reminders after delete', afterReminder, 200);
    check('reminder removed', afterReminderBody.length === 0);
  }

  const markAll = await api('PUT', '/api/notifications/read-all', { token });
  expectStatus('PUT /api/notifications/read-all', markAll, 200);
  const afterRead = await api('GET', '/api/notifications', { token });
  const afterReadBody = expectStatus('GET /api/notifications after read-all', afterRead, 200);
  check('all notifications marked read', afterReadBody.unread === 0);

  section('Support tickets');
  const ticketCreate = await api('POST', '/api/support', {
    token,
    body: { subject: 'E2E Support', category: 'technical', priority: 'high', message: 'Need help' },
  });
  const ticket = expectStatus('POST /api/support', ticketCreate, 201);
  check('ticket starts with a support reply', ticket.replies?.length === 1);

  if (ticket?._id) {
    const ticketGet = await api('GET', `/api/support/${ticket._id}`, { token });
    expectStatus('GET /api/support/:id', ticketGet, 200);

    const ticketReply = await api('POST', `/api/support/${ticket._id}/reply`, {
      token,
      body: { message: 'Following up with more detail' },
    });
    const repliedTicket = expectStatus('POST /api/support/:id/reply', ticketReply, 201);
    check('ticket reply appended', repliedTicket.replies?.length === 2);

    const close = await api('PUT', `/api/support/${ticket._id}/close`, { token });
    const closedTicket = expectStatus('PUT /api/support/:id/close', close, 200);
    check('ticket closed', closedTicket.status === 'closed');
  }

  section('Community, public profiles & forum');
  const search = await api('GET', '/api/community/search?query=e2esecond', { token });
  const searchBody = expectStatus('GET /api/community/search', search, 200);
  const secondProfile = (searchBody || []).find((user) => user.username === 'e2esecond');
  check('community search finds the second user', Boolean(secondProfile));

  if (secondProfile?._id) {
    const publicProfile = await api('GET', `/api/community/users/${secondProfile._id}`, { token });
    const publicBody = expectStatus('GET /api/community/users/:id', publicProfile, 200);
    check('public profile returns stats', Boolean(publicBody.stats));
    check('public profile returns username', publicBody.user?.username === 'e2esecond');

    const follow = await api('POST', `/api/community/${secondProfile._id}/follow`, { token });
    const followBody = expectStatus('POST /api/community/:id/follow', follow, 200);
    check('follow action applied', followBody.isFollowing === true);
  }

  const forumCreate = await api('POST', '/api/community/forum', {
    token,
    body: { title: `E2E Forum ${runId}`, content: 'End-to-end forum post' },
  });
  const forumPost = expectStatus('POST /api/community/forum', forumCreate, 201);

  const forumList = await api('GET', '/api/community/forum', { token });
  const forumListBody = expectStatus('GET /api/community/forum', forumList, 200);
  check('forum post listed', (forumListBody.posts || []).length === 1);

  if (forumPost?._id) {
    const comment = await api('POST', `/api/community/forum/${forumPost._id}/comment`, {
      token: token2,
      body: { message: 'E2E comment' },
    });
    const commented = expectStatus('POST /api/community/forum/:id/comment', comment, 201);
    check('comment added to post', commented.comments?.length === 1);
  }

  const feed = await api('GET', '/api/community/feed', { token });
  const feedBody = expectStatus('GET /api/community/feed', feed, 200);
  check('community feed returns posts', Array.isArray(feedBody.posts));

  section('Preferences & GDPR');
  const preferences = await api('PUT', '/api/auth/preferences', {
    token,
    body: { theme: 'light', units: 'imperial' },
  });
  const preferencesBody = expectStatus('PUT /api/auth/preferences', preferences, 200);
  check('theme preference saved', preferencesBody.user?.preferences?.theme === 'light');
  check('units preference saved', preferencesBody.user?.preferences?.units === 'imperial');

  const consent = await api('GET', '/api/gdpr/consent', { token });
  const consentBody = expectStatus('GET /api/gdpr/consent', consent, 200);
  check('consent recorded at registration', consentBody.consentGiven === true);

  const withdraw = await api('PUT', '/api/gdpr/consent', { token, body: { consentGiven: false } });
  const withdrawn = expectStatus('PUT /api/gdpr/consent (withdraw)', withdraw, 200);
  check('consent withdrawn', withdrawn.consentGiven === false);

  const regrant = await api('PUT', '/api/gdpr/consent', { token, body: { consentGiven: true } });
  const regranted = expectStatus('PUT /api/gdpr/consent (regrant)', regrant, 200);
  check('consent regranted', regranted.consentGiven === true);

  const dataExport = await api('GET', '/api/gdpr/export', { token });
  const exportBody = expectStatus('GET /api/gdpr/export', dataExport, 200);
  const exported = exportBody.data || {};
  check('export includes workouts', exported.workouts?.length === 1);
  check('export includes routines', exported.workoutRoutines?.length === 1);
  check('export includes nutrition', exported.nutrition?.length === 1);
  check('export includes progress', exported.progress?.length === 2);
  check('export includes support tickets', exported.supportTickets?.length === 1);
  check('export includes forum posts', exported.forumPosts?.length === 1);

  section('Backups & logging');
  const backup = await exportData();
  backupPath = backup.backupPath;
  check('backup completed', backup.success === true, JSON.stringify(backup.errors));
  check('backup contains both users', backup.exportedCounts?.users === 2);
  check('backup contains the workout', backup.exportedCounts?.workouts === 1);
  check('backup contains routines', backup.exportedCounts?.workoutRoutines === 1);
  check('backup contains nutrition', backup.exportedCounts?.nutritions === 1);
  check('backup contains progress', backup.exportedCounts?.progress === 2);
  check(
    'routine backup file written',
    fs.existsSync(path.join(backup.backupPath, 'workoutRoutines.json'))
  );

  const accessLogPath = path.join(__dirname, '..', 'logs', 'access.log');
  const accessLog = fs.existsSync(accessLogPath) ? fs.readFileSync(accessLogPath, 'utf8') : '';
  check('access log written', accessLog.includes(runId), 'run id not found in access.log');

  const missing = await api('GET', `/api/e2e-missing-${runId}`);
  expectStatus('unknown API route returns 404', missing, 404);
  const errorLogPath = path.join(__dirname, '..', 'logs', 'error.log');
  const errorLog = fs.existsSync(errorLogPath) ? fs.readFileSync(errorLogPath, 'utf8') : '';
  check('error log written', errorLog.includes(runId), 'run id not found in error.log');

  section('Account deletion');
  if (token2) {
    const deleteAccount = await api('DELETE', '/api/gdpr/account', { token: token2 });
    expectStatus('DELETE /api/gdpr/account', deleteAccount, 200);

    const deletedLogin = await api('POST', '/api/auth/login', {
      body: { identifier: 'e2esecond', password: 'password123' },
    });
    expectStatus('deleted account can no longer log in', deletedLogin, 401);

    const searchAfterDelete = await api('GET', '/api/community/search?query=e2esecond', { token });
    const searchAfterBody = expectStatus('search after deletion', searchAfterDelete, 200);
    check(
      'deleted user removed from community search',
      (searchAfterBody || []).length === 0
    );
  }
};

const cleanup = async () => {
  if (avatarFile && fs.existsSync(avatarFile)) {
    try {
      fs.unlinkSync(avatarFile);
    } catch {
      /* best effort */
    }
  }
  if (backupPath && fs.existsSync(backupPath)) {
    try {
      fs.rmSync(backupPath, { recursive: true, force: true });
    } catch {
      /* best effort */
    }
  }
  try {
    await mongoose.connection.dropDatabase();
  } catch {
    /* best effort */
  }
  try {
    await mongoose.disconnect();
  } catch {
    /* best effort */
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
};

run()
  .catch((error) => {
    console.error('\nE2E run crashed:', error);
    check('E2E run completed without crashing', false, error.message);
  })
  .finally(async () => {
    await cleanup();
    const failed = results.filter((item) => !item.passed);
    console.log(
      `\n${results.length - failed.length}/${results.length} checks passed${
        failed.length ? ` — ${failed.length} failed` : ''
      }`
    );
    if (failed.length) {
      console.log('\nFailed checks:');
      failed.forEach((item) => console.log(`  - ${item.name}${item.detail ? `: ${item.detail}` : ''}`));
    }
    process.exitCode = failed.length ? 1 : 0;
  });
