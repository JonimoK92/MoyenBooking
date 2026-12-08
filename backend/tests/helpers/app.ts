import { randomBytes } from "node:crypto";
import { createApp, type AppDependencies } from "../../src/app";
import type { Queryable } from "../../src/repositories/bookingRepository";

/** Random secret generated for each test run: no secret value is stored in the repository. */
export function generateTestSecret(): string {
  return randomBytes(32).toString("hex");
}

export const TEST_JWT_SECRET = generateTestSecret();

/** Fixed clock so "future slot" rules never depend on when the tests run. */
export const TEST_NOW = new Date("2030-01-01T00:00:00.000Z");

/** A database stub whose query fails the test if the request ever reaches it. */
export function createUnreachableDatabase(): Queryable & { query: jest.Mock } {
  return {
    query: jest.fn(() => {
      throw new Error("The database must not be reached by this request.");
    }),
  } as unknown as Queryable & { query: jest.Mock };
}

export function createTestApp(overrides: Partial<AppDependencies> = {}) {
  return createApp({
    db: createUnreachableDatabase(),
    jwtSecret: TEST_JWT_SECRET,
    now: () => TEST_NOW,
    ...overrides,
  });
}
