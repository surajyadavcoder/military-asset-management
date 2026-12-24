const { app, request, loginAs, USERS } = require('./helpers');

describe('RBAC and base-level data isolation', () => {
  let adminToken, mumbaiToken, puneToken, logiToken;

  beforeAll(async () => {
    adminToken = await loginAs(USERS.admin);
    mumbaiToken = await loginAs(USERS.mumbaiCommander);
    puneToken = await loginAs(USERS.puneCommander);
    logiToken = await loginAs(USERS.logistics1);
  });

  test('admin can list users; base commander cannot', async () => {
    const asAdmin = await request(app).get('/api/users').set('Authorization', `Bearer ${adminToken}`);
    expect(asAdmin.status).toBe(200);
    expect(Array.isArray(asAdmin.body)).toBe(true);

    const asCommander = await request(app).get('/api/users').set('Authorization', `Bearer ${mumbaiToken}`);
    expect(asCommander.status).toBe(403);
  });

  test('logistics officer cannot manage users', async () => {
    const res = await request(app).get('/api/users').set('Authorization', `Bearer ${logiToken}`);
    expect(res.status).toBe(403);
  });

  test('base commander is scoped to their own base for purchases', async () => {
    // Mumbai commander querying their own base: allowed.
    const own = await request(app)
      .get('/api/purchases')
      .query({ baseId: 1 })
      .set('Authorization', `Bearer ${mumbaiToken}`);
    expect(own.status).toBe(200);
    expect(own.body.data.every((p) => p.base_id === 1)).toBe(true);

    // Mumbai commander querying Pune's base: forbidden.
    const other = await request(app)
      .get('/api/purchases')
      .query({ baseId: 2 })
      .set('Authorization', `Bearer ${mumbaiToken}`);
    expect(other.status).toBe(403);
  });

  test('base commander cannot create a purchase for a different base', async () => {
    const res = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${puneToken}`)
      .send({ baseId: 1, equipmentTypeId: 1, quantity: 5, purchaseDate: '2026-11-01' });
    expect(res.status).toBe(403);
  });

  test('admin can act across any base', async () => {
    const res = await request(app)
      .get('/api/purchases')
      .query({ baseId: 2 })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });

  test('without base filter, a base commander only sees their own base data', async () => {
    const res = await request(app).get('/api/purchases').set('Authorization', `Bearer ${mumbaiToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.every((p) => p.base_id === 1)).toBe(true);
  });
});
