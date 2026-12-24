const request = require('supertest');
const app = require('../src/app');

const PASSWORD = 'Password123!';

async function loginAs(email) {
  const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  if (res.status !== 200) {
    throw new Error(`Login failed for ${email}: ${JSON.stringify(res.body)}`);
  }
  return res.body.token;
}

const USERS = {
  admin: 'admin@military-assets.local',
  mumbaiCommander: 'commander.mumbai@military-assets.local',
  puneCommander: 'commander.pune@military-assets.local',
  delhiCommander: 'commander.delhi@military-assets.local',
  logistics1: 'logistics1@military-assets.local',
  logistics2: 'logistics2@military-assets.local',
};

module.exports = { app, request, loginAs, USERS, PASSWORD };
