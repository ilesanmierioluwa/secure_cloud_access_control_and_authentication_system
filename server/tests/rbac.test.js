const request = require('supertest');
const setup = require('./setup');

const { app, createTestUser, cleanupTestData, models } = setup;

beforeAll(async () => {
  await models.RateLimit.deleteMany({});
});

describe('RBAC — role-based access control', () => {
  test('standard_user gets 403 when accessing resource outside own scope', async () => {
    const Role = require('../models/Role');
    const stdRole = await Role.findOne({ name: 'standard_user' });
    const user = await createTestUser({ role: stdRole._id });

    const teamResource = await models.CloudResource.create({
      name: 'rbac-test-resource',
      type: 'file',
      owner_user_id: null,
      visibility_scope: 'team',
    });

    try {
      const loginRes = await request(app())
        .post('/api/auth/login')
        .send({ username: user.username, password: 'Str0ng#TestPass!1' })
        .set('Content-Type', 'application/json');
      expect(loginRes.status).toBe(200);
      const token = loginRes.body.accessToken;

      const listRes = await request(app())
        .get('/api/resources')
        .set('Authorization', `Bearer ${token}`);
      expect(listRes.status).toBe(200);
      const names = listRes.body.resources.map((r) => r.name);
      expect(names).not.toContain('rbac-test-resource');

      const directRes = await request(app())
        .get(`/api/resources/${teamResource._id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(directRes.status).toBe(403);
      expect(directRes.body.code).toBe('PERMISSION_DENIED');
    } finally {
      await models.CloudResource.deleteOne({ _id: teamResource._id });
      await cleanupTestData(user._id);
    }
  });

  test('admin can access any resource', async () => {
    const Role = require('../models/Role');
    const adminRole = await Role.findOne({ name: 'admin' });
    const admin = await createTestUser({ role: adminRole._id });

    const allResource = await models.CloudResource.findOneAndReplace(
      { name: 'rbac-admin-test' },
      { name: 'rbac-admin-test', type: 'setting', visibility_scope: 'all' },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    try {
      const loginRes = await request(app())
        .post('/api/auth/login')
        .send({ username: admin.username, password: 'Str0ng#TestPass!1' })
        .set('Content-Type', 'application/json');
      const token = loginRes.body.accessToken;

      const directRes = await request(app())
        .get(`/api/resources/${allResource._id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(directRes.status).toBe(200);
    } finally {
      await models.CloudResource.deleteOne({ name: 'rbac-admin-test' });
      await cleanupTestData(admin._id);
    }
  });

  test('standard_user gets 403 on admin endpoints', async () => {
    const Role = require('../models/Role');
    const stdRole = await Role.findOne({ name: 'standard_user' });
    const user = await createTestUser({ role: stdRole._id });
    try {
      const loginRes = await request(app())
        .post('/api/auth/login')
        .send({ username: user.username, password: 'Str0ng#TestPass!1' })
        .set('Content-Type', 'application/json');
      const token = loginRes.body.accessToken;

      const res = await request(app())
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
    } finally {
      await cleanupTestData(user._id);
    }
  });
});