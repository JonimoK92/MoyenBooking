// Suite par défaut : sans base de données. Les tests sur la base utilisent jest.db.config.cjs (npm run test:db).
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/tests"],
  testMatch: ["**/*.test.ts"],
  testPathIgnorePatterns: ["/node_modules/", "<rootDir>/tests/integration/db/"],
  clearMocks: true
};
