const { app, request, loginAs, USERS } = require('./helpers');

describe('Purchases', () => {
  let adminToken;

  beforeAll(async () => {
    adminToken = await loginAs(USERS.admin);
  });

  test('creates a purchase and it appears in the purchase history', async () => {
    const create = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ baseId: 1, equipmentTypeId: 8, quantity: 20, purchaseDate: '2026-11-01' });
    expect(create.status).toBe(201);
    expect(create.body.quantity).toBe(20);

    const list = await request(app)
      .get('/api/purchases')
      .query({ baseId: 1, equipmentTypeId: 8 })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data.some((p) => p.id === create.body.id)).toBe(true);
  });

  test('rejects a purchase with a non-positive quantity', async () => {
    const res = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ baseId: 1, equipmentTypeId: 8, quantity: 0, purchaseDate: '2026-11-01' });
    expect(res.status).toBe(400);
  });

  test('rejects a purchase with a malformed date', async () => {
    const res = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ baseId: 1, equipmentTypeId: 8, quantity: 1, purchaseDate: '01-11-2026' });
    expect(res.status).toBe(400);
  });
});
