const { app, request, loginAs, USERS } = require('./helpers');

describe('Expenditures', () => {
  let puneToken;

  beforeAll(async () => {
    puneToken = await loginAs(USERS.puneCommander);
  });

  test('records an expenditure and it reduces available stock', async () => {
    const before = await request(app)
      .get('/api/dashboard')
      .query({ startDate: '2026-01-01', endDate: '2026-12-31', baseId: 2, equipmentTypeId: 4 })
      .set('Authorization', `Bearer ${puneToken}`);

    const exp = await request(app)
      .post('/api/expenditures')
      .set('Authorization', `Bearer ${puneToken}`)
      .send({ baseId: 2, equipmentTypeId: 4, quantity: 2, expenditureDate: '2026-11-12', reason: 'Damaged in field exercise' });
    expect(exp.status).toBe(201);

    const after = await request(app)
      .get('/api/dashboard')
      .query({ startDate: '2026-01-01', endDate: '2026-12-31', baseId: 2, equipmentTypeId: 4 })
      .set('Authorization', `Bearer ${puneToken}`);
    expect(after.body.closingBalance).toBe(before.body.closingBalance - 2);
  });

  test('rejects an expenditure without a reason', async () => {
    const res = await request(app)
      .post('/api/expenditures')
      .set('Authorization', `Bearer ${puneToken}`)
      .send({ baseId: 2, equipmentTypeId: 4, quantity: 1, expenditureDate: '2026-11-12' });
    expect(res.status).toBe(400);
  });

  test('rejects an expenditure exceeding available stock', async () => {
    const res = await request(app)
      .post('/api/expenditures')
      .set('Authorization', `Bearer ${puneToken}`)
      .send({ baseId: 2, equipmentTypeId: 4, quantity: 999999, expenditureDate: '2026-11-12', reason: 'test' });
    expect(res.status).toBe(400);
  });
});
