const { app, request, loginAs, USERS } = require('./helpers');

describe('Dashboard calculations', () => {
  let adminToken;

  beforeAll(async () => {
    adminToken = await loginAs(USERS.admin);
  });

  test('net movement and closing balance follow the documented formula for an isolated equipment/base pair', async () => {
    // Use a fresh equipment type + isolated dates so no other test's data can interfere.
    const newEquip = await request(app)
      .post('/api/equipment-types')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Test Drone Unit', category: 'Surveillance', unit: 'unit' });
    expect(newEquip.status).toBe(201);
    const equipmentTypeId = newEquip.body.id;

    await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ baseId: 1, equipmentTypeId, quantity: 30, purchaseDate: '2026-12-01' });

    await request(app)
      .post('/api/expenditures')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ baseId: 1, equipmentTypeId, quantity: 5, expenditureDate: '2026-12-02', reason: 'test consumption' });

    const assign = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ baseId: 1, equipmentTypeId, personnelName: 'Test Pilot', quantity: 7, assignedDate: '2026-12-03' });
    expect(assign.status).toBe(201);

    const dashboard = await request(app)
      .get('/api/dashboard')
      .query({ startDate: '2026-12-01', endDate: '2026-12-31', baseId: 1, equipmentTypeId })
      .set('Authorization', `Bearer ${adminToken}`);

    expect(dashboard.status).toBe(200);
    expect(dashboard.body.openingBalance).toBe(0);
    expect(dashboard.body.totalPurchases).toBe(30);
    expect(dashboard.body.transferIn).toBe(0);
    expect(dashboard.body.transferOut).toBe(0);
    expect(dashboard.body.netMovement).toBe(30);
    expect(dashboard.body.totalExpended).toBe(5);
    expect(dashboard.body.assignedOutstanding).toBe(7);
    // closing = opening(0) + netMovement(30) - assigned(7) - expended(5) = 18
    expect(dashboard.body.closingBalance).toBe(18);
  });

  test('rejects a dashboard request missing required date params', async () => {
    const res = await request(app)
      .get('/api/dashboard')
      .query({ baseId: 1 })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });
});
