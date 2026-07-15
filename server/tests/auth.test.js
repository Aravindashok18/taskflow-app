const request = require('supertest');
const createApp = require('../src/app');
const User = require('../src/models/User');

const app = createApp();

function uniqueEmail(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
}

describe('Auth routes', () => {
  describe('POST /api/auth/register', () => {
    it('registers a new user and returns a token', async () => {
      const email = uniqueEmail('register');
      const res = await request(app).post('/api/auth/register').send({
        name: 'Ada Lovelace',
        email,
        password: 'password123'
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe(email);
      expect(res.body.user.password).toBeUndefined();
    });

    it('rejects registration with an invalid email', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Bad Email',
        email: 'not-an-email',
        password: 'password123'
      });

      expect(res.status).toBe(400);
    });

    it('rejects registration with a short password', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Short Pw',
        email: uniqueEmail('shortpw'),
        password: '123'
      });

      expect(res.status).toBe(400);
    });

    it('rejects duplicate email registration', async () => {
      const email = uniqueEmail('dup');
      await request(app).post('/api/auth/register').send({
        name: 'First User',
        email,
        password: 'password123'
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email,
        password: 'password123'
      });

      expect(res.status).toBe(409);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with correct credentials', async () => {
      const email = uniqueEmail('login');
      await request(app).post('/api/auth/register').send({
        name: 'Login User',
        email,
        password: 'password123'
      });

      const res = await request(app).post('/api/auth/login').send({
        email,
        password: 'password123'
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
    });

    it('rejects login with wrong password', async () => {
      const email = uniqueEmail('wrongpw');
      await request(app).post('/api/auth/register').send({
        name: 'Wrong Pw User',
        email,
        password: 'password123'
      });

      const res = await request(app).post('/api/auth/login').send({
        email,
        password: 'wrongpassword'
      });

      expect(res.status).toBe(401);
    });

    it('rejects login for a non-existent user', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: uniqueEmail('nouser'),
        password: 'password123'
      });

      expect(res.status).toBe(401);
    });

    it('rejects login missing password', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: uniqueEmail('nopw')
      });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns the current user when authenticated', async () => {
      const email = uniqueEmail('me');
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Me User',
        email,
        password: 'password123'
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${registerRes.body.token}`);

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe(email);
    });

    it('rejects requests without a token', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('rejects requests with a malformed token', async () => {
      const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage.token.value');
      expect(res.status).toBe(401);
    });

    it('rejects requests with an authorization header missing Bearer prefix', async () => {
      const res = await request(app).get('/api/auth/me').set('Authorization', 'sometoken');
      expect(res.status).toBe(401);
    });

    it('rejects a token belonging to a user that no longer exists', async () => {
      const email = uniqueEmail('deleted');
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Deleted User',
        email,
        password: 'password123'
      });

      await User.deleteOne({ email: email.toLowerCase() });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${registerRes.body.token}`);

      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/no longer exists/);
    });
  });

  describe('Unknown routes', () => {
    it('returns 404 for an unknown route', async () => {
      const res = await request(app).get('/api/does-not-exist');
      expect(res.status).toBe(404);
    });

    it('returns ok on the health check route', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });
  });
});
