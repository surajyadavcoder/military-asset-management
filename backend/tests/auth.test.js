const { app, request, USERS, PASSWORD } = require('./helpers');

describe('Authentication', () => {
  test('logs in with valid credentials and returns a JWT', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: USERS.admin, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.role).toBe('ADMIN');
  });

  test('rejects an invalid password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: USERS.admin, password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  test('rejects an unknown email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@military-assets.local', password: PASSWORD });
    expect(res.status).toBe(401);
  });

  test('rejects malformed login payloads', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
  });

  test('never exposes password_hash in any auth response', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: USERS.admin, password: PASSWORD });
    expect(JSON.stringify(login.body)).not.toMatch(/password_hash/);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(JSON.stringify(me.body)).not.toMatch(/password_hash|password/);
  });

  test('rejects requests without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('rejects requests with a malformed token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });
});
