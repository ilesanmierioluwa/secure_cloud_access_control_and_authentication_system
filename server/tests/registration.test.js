const request = require('supertest');
const bcrypt = require('bcrypt');
const setup = require('./setup');

const { app, uniqueEmail, uniqueUsername, cleanupTestData, models } = setup;

describe('Registration & Password Policy', () => {
  test('rejects weak password (too short, no uppercase digit special)', async () => {
    const res = await request(app())
      .post('/api/auth/register')
      .send({ username: uniqueUsername(), email: uniqueEmail(), password: 'shortweak' })
      .set('Content-Type', 'application/json');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('WEAK_PASSWORD');
  });

  test('rejects breached password that otherwise meets policy', async () => {
    const res = await request(app())
      .post('/api/auth/register')
      .send({ username: uniqueUsername(), email: uniqueEmail(), password: 'Password123456!' })
      .set('Content-Type', 'application/json');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('WEAK_PASSWORD');
    expect(res.body.message).toContain('data breach');
  });

  test('rejects password with both policy failure and breach', async () => {
    const res = await request(app())
      .post('/api/auth/register')
      .send({ username: uniqueUsername(), email: uniqueEmail(), password: 'password' })
      .set('Content-Type', 'application/json');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('WEAK_PASSWORD');
    const msg = res.body.message;
    expect(msg).toContain('at least 12 characters');
    expect(msg).toContain('at least one uppercase letter');
    expect(msg).toContain('at least one digit');
    expect(msg).toContain('at least one special character');
    expect(msg).toContain('data breach');
  });

  test('password is stored hashed, never plaintext', async () => {
    const username = uniqueUsername();
    const email = uniqueEmail();
    const plain = 'Str0ng#SecurePass!1';
    const res = await request(app())
      .post('/api/auth/register')
      .send({ username, email, password: plain })
      .set('Content-Type', 'application/json');
    expect(res.status).toBe(201);

    const user = await models.User.findOne({ username }).select('password_hash');
    expect(user.password_hash).not.toBe(plain);
    expect(user.password_hash.startsWith('$2b$')).toBe(true);
    expect(await bcrypt.compare(plain, user.password_hash)).toBe(true);
    await cleanupTestData(user._id);
  });

  test('rejects duplicate username or email', async () => {
    const username = uniqueUsername();
    const email = uniqueEmail();
    await request(app())
      .post('/api/auth/register')
      .send({ username, email, password: 'Str0ng#Pass123!x' })
      .set('Content-Type', 'application/json');
    const res = await request(app())
      .post('/api/auth/register')
      .send({ username, email: 'diff@test.com', password: 'Str0ng#Pass123!x' })
      .set('Content-Type', 'application/json');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('USER_EXISTS');

    await models.User.deleteOne({ username });
  });
});