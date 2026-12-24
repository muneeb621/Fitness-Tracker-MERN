const request = require('supertest');
const mongoose = require('mongoose');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const app = require('../server');

// Initialize app for testing
let server;

beforeAll(async () => {
  // Connect to test database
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
});

const registerPayload = (overrides = {}) => ({
  name: 'Test User',
  username: 'testuser',
  email: 'test@example.com',
  password: 'password123',
  consentGiven: true,
  ...overrides,
});

describe('Auth API', () => {
  describe('POST /api/auth/register', () => {
    it('should reject a duplicate username', async () => {
      await request(server).post('/api/auth/register').send(registerPayload());

      const res = await request(server)
        .post('/api/auth/register')
        .send(registerPayload({ email: 'second@example.com' }));

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/username is already taken/i);
    });

    it('should require a username', async () => {
      const res = await request(server)
        .post('/api/auth/register')
        .send({ name: 'No Handle', email: 'nohandle@example.com', password: 'password123' });

      expect(res.status).toBe(400);
    });

    it('should create an unverified account and send a code instead of a token', async () => {
      const res = await request(server).post('/api/auth/register').send(registerPayload());

      expect(res.status).toBe(201);
      expect(res.body.requiresVerification).toBe(true);
      expect(res.body.email).toBe('test@example.com');
      expect(res.body.devCode).toMatch(/^\d{6}$/);
      expect(res.body.token).toBeUndefined();

      const user = await User.findOne({ email: 'test@example.com' }).select('+otpHash');
      expect(user).toBeTruthy();
      expect(user.emailVerified).toBe(false);
      expect(user.otpHash).toBeTruthy();
    });

    it('should fail without consentGiven', async () => {
      const res = await request(server)
        .post('/api/auth/register')
        .send(registerPayload({ email: 'test2@example.com', consentGiven: undefined }));

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('consent');
    });

    it('should reject an email that is already verified', async () => {
      await User.create({
        name: 'Existing',
        email: 'taken@example.com',
        password: 'password123',
        emailVerified: true,
      });

      const res = await request(server)
        .post('/api/auth/register')
        .send(registerPayload({ email: 'taken@example.com' }));

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('already exists');
    });
  });

  describe('POST /api/auth/verify-otp', () => {
    it('should verify the email with the correct code and return a token', async () => {
      const registration = await request(server)
        .post('/api/auth/register')
        .send(registerPayload());

      const res = await request(server)
        .post('/api/auth/verify-otp')
        .send({ email: 'test@example.com', otp: registration.body.devCode });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe('test@example.com');
      expect(res.body.user.emailVerified).toBe(true);

      const user = await User.findOne({ email: 'test@example.com' }).select('+otpHash');
      expect(user.emailVerified).toBe(true);
      expect(user.otpHash).toBeNull();
    });

    it('should reject an incorrect code and count the attempt', async () => {
      await request(server).post('/api/auth/register').send(registerPayload());

      const res = await request(server)
        .post('/api/auth/verify-otp')
        .send({ email: 'test@example.com', otp: '000000' });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('OTP_INVALID');
      expect(res.body.message).toContain('remaining');

      const user = await User.findOne({ email: 'test@example.com' });
      expect(user.otpAttempts).toBe(1);
    });

    it('should reject an expired code', async () => {
      const registration = await request(server)
        .post('/api/auth/register')
        .send(registerPayload());

      await User.updateOne(
        { email: 'test@example.com' },
        { $set: { otpExpiresAt: new Date(Date.now() - 1000) } }
      );

      const res = await request(server)
        .post('/api/auth/verify-otp')
        .send({ email: 'test@example.com', otp: registration.body.devCode });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('OTP_EXPIRED');
    });
  });

  describe('POST /api/auth/resend-otp', () => {
    it('should issue a new code after the cooldown', async () => {
      await request(server).post('/api/auth/register').send(registerPayload());

      await User.updateOne({ email: 'test@example.com' }, { $set: { otpLastSentAt: null } });

      const res = await request(server)
        .post('/api/auth/resend-otp')
        .send({ email: 'test@example.com' });

      expect(res.status).toBe(200);
      expect(res.body.requiresVerification).toBe(true);
      expect(res.body.devCode).toMatch(/^\d{6}$/);
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login a verified user', async () => {
      await User.create({
        name: 'Test',
        email: 'login@example.com',
        password: 'password123',
        emailVerified: true,
      });

      const res = await request(server)
        .post('/api/auth/login')
        .send({
          email: 'login@example.com',
          password: 'password123',
        });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe('login@example.com');
    });

    it('should block login until the email is verified', async () => {
      await request(server).post('/api/auth/register').send(registerPayload());

      const res = await request(server)
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'password123' });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
    });

    it('should fail with wrong password', async () => {
      await User.create({
        name: 'Test',
        email: 'login@example.com',
        password: 'password123',
        emailVerified: true,
      });

      const res = await request(server)
        .post('/api/auth/login')
        .send({
          email: 'login@example.com',
          password: 'wrongpassword',
        });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email/username or password');
    });

    it('should login with a username instead of an email', async () => {
      await User.create({
        name: 'Test',
        username: 'loginuser',
        email: 'login@example.com',
        password: 'password123',
        emailVerified: true,
      });

      const res = await request(server)
        .post('/api/auth/login')
        .send({ identifier: 'loginuser', password: 'password123' });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.username).toBe('loginuser');
    });
  });

  describe('PUT /api/auth/profile', () => {
    it('should require verification when the email changes', async () => {
      const user = await User.create({
        name: 'Me',
        email: 'old@example.com',
        password: 'password123',
        emailVerified: true,
      });

      const res = await request(server)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${generateToken(user._id)}`)
        .send({ email: 'new@example.com' });

      expect(res.status).toBe(200);
      expect(res.body.requiresVerification).toBe(true);
      expect(res.body.email).toBe('new@example.com');
      expect(res.body.devCode).toMatch(/^\d{6}$/);

      const updated = await User.findById(user._id);
      expect(updated.email).toBe('new@example.com');
      expect(updated.emailVerified).toBe(false);
    });
  });

  describe('GET /api/auth/me', () => {
    it('should get current user', async () => {
      const user = await User.create({ name: 'Me', email: 'me@example.com', password: 'password123' });

      const res = await request(server)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${generateToken(user._id)}`);

      expect(res.status).toBe(200);
      expect(res.body.user.name).toBe('Me');
    });
  });
});
