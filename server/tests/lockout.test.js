const request = require('supertest');
const bcrypt = require('bcrypt');
const setup = require('./setup');

const { app, createTestUser, cleanupTestData, models } = setup;

describe('Account Lockout', () => {
  beforeAll(async () => {
    await models.RateLimit.deleteMany({});
  });

  test('5 failed logins locks account; 6th correct password is rejected', async () => {
    const user = await createTestUser();
    try {
      for (let i = 0; i < 5; i++) {
        const res = await request(app())
          .post('/api/auth/login')
          .send({ username: user.username, password: 'WrongPassword1!' })
          .set('Content-Type', 'application/json');
        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Invalid username or password');
      }

      const res = await request(app())
        .post('/api/auth/login')
        .send({ username: user.username, password: 'Str0ng#TestPass!1' })
        .set('Content-Type', 'application/json');
      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid username or password');

      const locked = await models.User.findById(user._id);
      expect(locked.is_locked).toBe(true);
      expect(new Date(locked.locked_until).getTime()).toBeGreaterThan(Date.now());
    } finally {
      await cleanupTestData(user._id);
    }
  });
});