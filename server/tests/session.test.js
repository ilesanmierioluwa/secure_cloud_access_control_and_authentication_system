const request = require('supertest');
const bcrypt = require('bcrypt');
const setup = require('./setup');

const { app, createTestUser, cleanupTestData, models } = setup;

beforeAll(async () => {
  await models.RateLimit.deleteMany({});
});

describe('Session Management', () => {
  test('revoked refresh token cannot obtain new access token', async () => {
    const user = await createTestUser();
    let refreshCookie;
    try {
      // Login
      const loginRes = await request(app())
        .post('/api/auth/login')
        .send({ username: user.username, password: 'Str0ng#TestPass!1' })
        .set('Content-Type', 'application/json');
      expect(loginRes.status).toBe(200);
      refreshCookie = loginRes.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));

      // Logout (revokes token)
      await request(app())
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
        .set('Cookie', refreshCookie);

      // Try to refresh with revoked token
      const refreshRes = await request(app())
        .post('/api/auth/refresh')
        .set('Cookie', refreshCookie);
      expect(refreshRes.status).toBe(401);
      expect(refreshRes.body.code).toBe('REFRESH_TOKEN_INVALID');
    } finally {
      await cleanupTestData(user._id);
    }
  });

  test('valid refresh token obtains new access token', async () => {
    const user = await createTestUser();
    try {
      const loginRes = await request(app())
        .post('/api/auth/login')
        .send({ username: user.username, password: 'Str0ng#TestPass!1' })
        .set('Content-Type', 'application/json');
      const refreshCookie = loginRes.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));

      const refreshRes = await request(app())
        .post('/api/auth/refresh')
        .set('Cookie', refreshCookie);
      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.accessToken).toBeDefined();
      expect(refreshRes.body.accessToken).not.toBe(loginRes.body.accessToken);
    } finally {
      await cleanupTestData(user._id);
    }
  });
});