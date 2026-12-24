const request = require('supertest');
const mongoose = require('mongoose');
const User = require('../models/User');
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
});

describe('GDPR API', () => {
  let user;

  beforeEach(async () => {
    user = await User.create({
      name: 'GDPR User',
      email: 'gdpr@example.com',
      password: 'password123',
      consentGiven: false,
    });
  });

  describe('GET /api/gdpr/consent', () => {
    it('should return consent status', async () => {
      const res = await request(server)
        .get('/api/gdpr/consent')
        .set('Authorization', `Bearer ${generateToken(user._id)}`);

      expect(res.status).toBe(200);
      expect(res.body.consentGiven).toBe(false);
    });
  });

  describe('PUT /api/gdpr/consent', () => {
    it('should update consent given', async () => {
      const res = await request(server)
        .put('/api/gdpr/consent')
        .set('Authorization', `Bearer ${generateToken(user._id)}`)
        .send({ consentGiven: true });

      expect(res.status).toBe(200);
      expect(res.body.consentGiven).toBe(true);
      expect(res.body.consentDate).toBeDefined();
    });

    it('should withdraw consent', async () => {
      // First give consent
      await request(server)
        .put('/api/gdpr/consent')
        .set('Authorization', `Bearer ${generateToken(user._id)}`)
        .send({ consentGiven: true });

      // Then withdraw
      const res = await request(server)
        .put('/api/gdpr/consent')
        .set('Authorization', `Bearer ${generateToken(user._id)}`)
        .send({ consentGiven: false });

      expect(res.status).toBe(200);
      expect(res.body.consentGiven).toBe(false);
      expect(res.body.consentDate).toBeNull();
    });
  });

  describe('GET /api/gdpr/export', () => {
    it('should export user data', async () => {
      const res = await request(server)
        .get('/api/gdpr/export')
        .set('Authorization', `Bearer ${generateToken(user._id)}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toBeDefined();
      expect(res.body.format).toBe('json');
    });
  });

  describe('DELETE /api/gdpr/account', () => {
    it('should permanently delete account', async () => {
      const res = await request(server)
        .delete('/api/gdpr/account')
        .set('Authorization', `Bearer ${generateToken(user._id)}`);

      expect(res.status).toBe(200);
      expect(res.body.message).toContain('deleted');

      // User should no longer exist
      const deletedUser = await User.findById(user._id);
      expect(deletedUser).toBeNull();
    });
  });
});