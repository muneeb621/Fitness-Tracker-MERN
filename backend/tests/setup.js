// Setup file for tests - connects to a test database
// This will be configured with a test MongoDB URI in CI/CD

process.env.JWT_SECRET = 'test-secret-key';
process.env.NODE_ENV = 'test';