import { randomBytes } from "node:crypto";
import { createApp, type AppDependencies } from "../../src/app";
import type { Queryable } from "../../src/repositories/bookingRepository";

/** Secret aléatoire généré à chaque exécution : aucune valeur secrète n'est stockée dans le dépôt. */
export function generateTestSecret(): string {
  return randomBytes(32).toString("hex");
}

export const TEST_JWT_SECRET = generateTestSecret();

/** Horloge figée pour que les règles de "créneau futur" ne dépendent pas du moment où les tests tournent. */
export const TEST_NOW = new Date("2030-01-01T00:00:00.000Z");

/** Base factice dont query fait échouer le test si la requête l'atteint. */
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
