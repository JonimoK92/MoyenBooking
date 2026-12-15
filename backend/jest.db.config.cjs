// Tests nécessitant la base de test PostgreSQL (DATABASE_TEST_URL, nom terminé par _test).
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/tests/integration/db"],
  testMatch: ["**/*.test.ts"],
  clearMocks: true
};
