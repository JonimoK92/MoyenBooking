// Tests that need the PostgreSQL test database (DATABASE_TEST_URL, name ending in _test).
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/tests/integration/db"],
  testMatch: ["**/*.test.ts"],
  clearMocks: true
};
