const { app, request, loginAs, USERS } = require('./helpers');

describe('Assignments', () => {
  let delhiToken;

  beforeAll(async () => {
    delhiToken = await loginAs(USERS.delhiCommander);
  });

  test('assigns equipment to personnel, reducing available stock', async () => {
    const before = await request(app)
      .get('/api/dashboard')
      .query({ startDate: '2026-01-01', endDate: '2026-12-31', baseId: 3, equipmentTypeId: 7 })
      .set('Authorization', `Bearer ${delhiToken}`);
    const closingBefore = before.body.closingBalance;

    const assign = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${delhiToken}`)
      .send({
        baseId: 3,
        equipmentTypeId: 7,
        personnelName: 'Capt. Test Officer',
        personnelDetails: 'Test Unit',
        quantity: 4,
        assignedDate: '2026-11-10',
      });
    expect(assign.status).toBe(201);
    expect(assign.body.status).toBe('ASSIGNED');

    const after = await request(app)
      .get('/api/dashboard')
      .query({ startDate: '2026-01-01', endDate: '2026-12-31', baseId: 3, equipmentTypeId: 7 })
      .set('Authorization', `Bearer ${delhiToken}`);
    expect(after.body.closingBalance).toBe(closingBefore - 4);

    return assign.body.id;
  });

  test('rejects an assignment that exceeds available stock', async () => {
    const res = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${delhiToken}`)
      .send({
        baseId: 3,
        equipmentTypeId: 7,
        personnelName: 'Capt. Overreach',
        quantity: 999999,
        assignedDate: '2026-11-10',
      });
    expect(res.status).toBe(400);
  });

  test('returning an assignment restores available stock', async () => {
    const assign = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${delhiToken}`)
      .send({
        baseId: 3,
        equipmentTypeId: 7,
        personnelName: 'Lt. Return Test',
        quantity: 3,
        assignedDate: '2026-11-11',
      });
    expect(assign.status).toBe(201);

    const beforeReturn = await request(app)
      .get('/api/dashboard')
      .query({ startDate: '2026-01-01', endDate: '2026-12-31', baseId: 3, equipmentTypeId: 7 })
      .set('Authorization', `Bearer ${delhiToken}`);

    const ret = await request(app)
      .post(`/api/assignments/${assign.body.id}/return`)
      .set('Authorization', `Bearer ${delhiToken}`)
      .send({ returnedDate: '2026-11-15' });
    expect(ret.status).toBe(200);
    expect(ret.body.status).toBe('RETURNED');

    const afterReturn = await request(app)
      .get('/api/dashboard')
      .query({ startDate: '2026-01-01', endDate: '2026-12-31', baseId: 3, equipmentTypeId: 7 })
      .set('Authorization', `Bearer ${delhiToken}`);
    expect(afterReturn.body.closingBalance).toBe(beforeReturn.body.closingBalance + 3);
  });

  test('an already-returned assignment cannot be returned again', async () => {
    const assign = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${delhiToken}`)
      .send({
        baseId: 3,
        equipmentTypeId: 7,
        personnelName: 'Sgt. Double Return',
        quantity: 1,
        assignedDate: '2026-11-12',
      });
    const firstReturn = await request(app)
      .post(`/api/assignments/${assign.body.id}/return`)
      .set('Authorization', `Bearer ${delhiToken}`)
      .send({ returnedDate: '2026-11-16' });
    expect(firstReturn.status).toBe(200);

    const secondReturn = await request(app)
      .post(`/api/assignments/${assign.body.id}/return`)
      .set('Authorization', `Bearer ${delhiToken}`)
      .send({ returnedDate: '2026-11-17' });
    expect(secondReturn.status).toBe(400);
  });
});
