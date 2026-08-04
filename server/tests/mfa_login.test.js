const request = require('supertest');
const speakeasy = require('speakeasy');
const bcrypt = require('bcrypt');
const setup = require('./setup');

const { app, createTestUser, cleanupTestData, models } = setup;

beforeAll(async () => {
  await models.RateLimit.deleteMany({});
});

describe('Login & MFA', () => {
  test('login without correct MFA code rejected when mfa_enabled=true', async () => {
    const user = await createTestUser({ mfa_enabled: true, mfa_secret: speakeasy.generateSecret({ length: 20 }).base32 });
    try {
      const res = await request(app())
        .post('/api/auth/login')
        .send({ username: user.username, password: 'Str0ng#TestPass!1', totpCode: '000000' })
        .set('Content-Type', 'application/json');
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('MFA_INVALID');
    } finally {
      await cleanupTestData(user._id);
    }
  });

  test('login with valid MFA code succeeds', async () => {
    const secret = speakeasy.generateSecret({ length: 20 });
    const user = await createTestUser({ mfa_enabled: true, mfa_secret: secret.base32 });
    const validCode = speakeasy.totp({ secret: secret.base32, encoding: 'base32' });
    try {
      const res = await request(app())
        .post('/api/auth/login')
        .send({ username: user.username, password: 'Str0ng#TestPass!1', totpCode: validCode })
        .set('Content-Type', 'application/json');
      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeDefined();
      expect(res.body.mfaEnabled).toBe(true);
    } finally {
      await cleanupTestData(user._id);
    }
  });

  test('login with correct password but mfa_enabled returns mfaRequired', async () => {
    const secret = speakeasy.generateSecret({ length: 20 });
    const user = await createTestUser({ mfa_enabled: true, mfa_secret: secret.base32 });
    try {
      const res = await request(app())
        .post('/api/auth/login')
        .send({ username: user.username, password: 'Str0ng#TestPass!1' })
        .set('Content-Type', 'application/json');
      expect(res.status).toBe(200);
      expect(res.body.mfaRequired).toBe(true);
      expect(res.body.accessToken).toBeUndefined();
    } finally {
      await cleanupTestData(user._id);
    }
  });

  test('generic error for invalid credentials', async () => {
    const res = await request(app())
      .post('/api/auth/login')
      .send({ username: 'nonexistent', password: 'WhateverPass1!' })
      .set('Content-Type', 'application/json');
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid username or password');
  });
});