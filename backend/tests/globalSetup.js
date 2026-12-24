const { execSync } = require('child_process');
const path = require('path');

module.exports = async () => {
  process.env.NODE_ENV = 'test';
  require('dotenv').config();

  const root = path.join(__dirname, '..');
  const env = { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL };

  // Apply Prisma migrations to the test database, then load deterministic demo data.
  execSync('npx prisma migrate deploy', { cwd: root, stdio: 'inherit', env });
  execSync('node db/seed.js', { cwd: root, stdio: 'inherit', env });
};
