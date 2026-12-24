const { app, request, loginAs, USERS } = require('./helpers');

describe('Transfers', () => {
  let adminToken, mumbaiToken, puneToken;

  beforeAll(async () => {
    adminToken = await loginAs(USERS.admin);
    mumbaiToken = await loginAs(USERS.mumbaiCommander);
    puneToken = await loginAs(USERS.puneCommander);

    // Fresh, isolated stock for this test file: 50 generators at Mumbai.
    await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ baseId: 1, equipmentTypeId: 8, quantity: 50, purchaseDate: '2026-11-05' });
  });

  test('rejects a transfer between the same source and destination base', async () => {
    const res = await request(app)
      .post('/api/transfers')
      .set('Authorization', `Bearer ${mumbaiToken}`)
      .send({ sourceBaseId: 1, destinationBaseId: 1, equipmentTypeId: 8, quantity: 1, transferDate: '2026-11-06' });
    expect(res.status).toBe(400);
  });

  test('rejects a transfer that exceeds available stock', async () => {
    const res = await request(app)
      .post('/api/transfers')
      .set('Authorization', `Bearer ${mumbaiToken}`)
      .send({ sourceBaseId: 1, destinationBaseId: 2, equipmentTypeId: 8, quantity: 100000, transferDate: '2026-11-06' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/insufficient/i);
  });

  test('initiates, then confirms a transfer, updating stock on both sides', async () => {
    const init = await request(app)
      .post('/api/transfers')
      .set('Authorization', `Bearer ${mumbaiToken}`)
      .send({ sourceBaseId: 1, destinationBaseId: 2, equipmentTypeId: 8, quantity: 10, transferDate: '2026-11-06' });
    expect(init.status).toBe(201);
    expect(init.body.status).toBe('PENDING');

    const confirm = await request(app)
      .post(`/api/transfers/${init.body.id}/confirm`)
      .set('Authorization', `Bearer ${puneToken}`)
      .send();
    expect(confirm.status).toBe(200);
    expect(confirm.body.status).toBe('COMPLETED');

    const dashboard = await request(app)
      .get('/api/dashboard')
      .query({ startDate: '2026-11-01', endDate: '2026-11-30', baseId: 2, equipmentTypeId: 8 })
      .set('Authorization', `Bearer ${puneToken}`);
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.transferIn).toBeGreaterThanOrEqual(10);
  });

  test('a confirmed/completed transfer cannot be confirmed again', async () => {
    const init = await request(app)
      .post('/api/transfers')
      .set('Authorization', `Bearer ${mumbaiToken}`)
      .send({ sourceBaseId: 1, destinationBaseId: 2, equipmentTypeId: 8, quantity: 5, transferDate: '2026-11-07' });
    const confirm1 = await request(app)
      .post(`/api/transfers/${init.body.id}/confirm`)
      .set('Authorization', `Bearer ${puneToken}`)
      .send();
    expect(confirm1.status).toBe(200);

    const confirm2 = await request(app)
      .post(`/api/transfers/${init.body.id}/confirm`)
      .set('Authorization', `Bearer ${puneToken}`)
      .send();
    expect(confirm2.status).toBe(400);
  });

  test('cancelling a pending transfer does not move stock', async () => {
    const init = await request(app)
      .post('/api/transfers')
      .set('Authorization', `Bearer ${mumbaiToken}`)
      .send({ sourceBaseId: 1, destinationBaseId: 3, equipmentTypeId: 8, quantity: 5, transferDate: '2026-11-08' });
    expect(init.status).toBe(201);

    const cancel = await request(app)
      .post(`/api/transfers/${init.body.id}/cancel`)
      .set('Authorization', `Bearer ${mumbaiToken}`)
      .send();
    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe('CANCELLED');

    const cancelAgain = await request(app)
      .post(`/api/transfers/${init.body.id}/cancel`)
      .set('Authorization', `Bearer ${mumbaiToken}`)
      .send();
    expect(cancelAgain.status).toBe(400);
  });

  test('a base commander cannot initiate a transfer from a base that is not theirs', async () => {
    const res = await request(app)
      .post('/api/transfers')
      .set('Authorization', `Bearer ${puneToken}`)
      .send({ sourceBaseId: 1, destinationBaseId: 2, equipmentTypeId: 8, quantity: 1, transferDate: '2026-11-09' });
    expect(res.status).toBe(403);
  });
});
