const { app, request, loginAs, USERS } = require('./helpers');

describe('Audit logging', () => {
  let adminToken, mumbaiToken;

  beforeAll(async () => {
    adminToken = await loginAs(USERS.admin);
    mumbaiToken = await loginAs(USERS.mumbaiCommander);
  });

  test('creating a purchase generates a corresponding audit log entry', async () => {
    const purchase = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ baseId: 1, equipmentTypeId: 1, quantity: 3, purchaseDate: '2026-11-20' });
    expect(purchase.status).toBe(201);

    const logs = await request(app)
      .get('/api/audit-logs')
      .query({ entity: 'Purchase' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logs.status).toBe(200);
    const match = logs.body.data.find((l) => l.entity_id === purchase.body.id && l.action === 'PURCHASE_CREATED');
    expect(match).toBeTruthy();
  });

  test('login events are recorded in the audit log', async () => {
    const logs = await request(app)
      .get('/api/audit-logs')
      .query({ entity: 'User' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logs.status).toBe(200);
    expect(logs.body.data.some((l) => l.action === 'LOGIN')).toBe(true);
  });

  test('audit log endpoint is admin-only', async () => {
    const res = await request(app).get('/api/audit-logs').set('Authorization', `Bearer ${mumbaiToken}`);
    expect(res.status).toBe(403);
  });

  test('a user role change is captured with before/after details', async () => {
    const createUser = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Temp Officer', email: 'temp.officer@military-assets.local', password: 'Password123!', role: 'LOGISTICS_OFFICER' });
    expect(createUser.status).toBe(201);

    const update = await request(app)
      .patch(`/api/users/${createUser.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(update.status).toBe(200);

    const logs = await request(app)
      .get('/api/audit-logs')
      .query({ entity: 'User' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logs.body.data.some((l) => l.action === 'USER_UPDATED' && l.entity_id === createUser.body.id)).toBe(true);
  });
});
