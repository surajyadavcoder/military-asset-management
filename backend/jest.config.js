module.exports = {
  testEnvironment: 'node',
  setupFiles: ['./tests/env.js'],globalSetup: '<rootDir>/tests/globalSetup.js',
  testTimeout: 20000,
  forceExit: true,
};
