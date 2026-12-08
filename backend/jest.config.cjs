// Default suite: runs without a database. Database tests use jest.db.config.cjs (npm run test:db).
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/tests"],
  testMatch: ["**/*.test.ts"],
  testPathIgnorePatterns: ["/node_modules/", "<rootDir>/tests/integration/db/"],
  clearMocks: true
};
