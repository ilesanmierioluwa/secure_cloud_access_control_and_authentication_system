const request = require('supertest');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const setup = require('./setup');

const { app, createTestUser, cleanupTestData, models } = setup;

beforeAll(async () => {
  await models.User.findOne({}).exec().catch(() => {});
  await models.RateLimit.deleteMany({}).catch(() => {});
});

describe('Password Reset', () => {
  test('reset token is single-use', async () => {
    const user = await createTestUser();
    try {
      // Request reset
      await request(app())
        .post('/api/auth/password-reset/request')
        .send({ email: user.email })
        .set('Content-Type', 'application/json');

      // Manually create a known token
      const raw = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(raw).digest('hex');
      await models.PasswordResetToken.create({
        user_id: user._id,
        token_hash: tokenHash,
        expires_at: new Date(Date.now() + 30 * 60 * 1000),
      });

      // First use — succeeds
      const res1 = await request(app())
        .post('/api/auth/password-reset/reset')
        .send({ token: raw, password: 'NewStr0ng#Pass!XYZ' })
        .set('Content-Type', 'application/json');
      expect(res1.status).toBe(200);
      expect(res1.body.message).toContain('successful');

      // Second use — fails
      const res2 = await request(app())
        .post('/api/auth/password-reset/reset')
        .send({ token: raw, password: 'AnotherNewStr0ng#Pwd!2' })
        .set('Content-Type', 'application/json');
      expect(res2.status).toBe(400);
      expect(res2.body.code).toBe('RESET_TOKEN_INVALID');
    } finally {
      await cleanupTestData(user._id);
    }
  });

  test('expired reset token is rejected', async () => {
    const user = await createTestUser();
    try {
      const raw = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(raw).digest('hex');
      await models.PasswordResetToken.create({
        user_id: user._id,
        token_hash: tokenHash,
        expires_at: new Date(Date.now() - 5000), // expired 5 seconds ago
      });

      const res = await request(app())
        .post('/api/auth/password-reset/reset')
        .send({ token: raw, password: 'NewStr0ng#Pass!XYZ' })
        .set('Content-Type', 'application/json');
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('RESET_TOKEN_EXPIRED');
    } finally {
      await cleanupTestData(user._id);
    }
  });
});