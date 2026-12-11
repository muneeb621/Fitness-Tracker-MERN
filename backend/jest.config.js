module.exports = {
  testEnvironment: 'node',
  // Reset mock state between tests
  resetMocks: true,
  // Run test files serially: they share one test database
  maxWorkers: 1,
  // Clear database between tests
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
};