import request from "supertest";
import { signAccessToken } from "../../src/auth/tokens";
import { createTestApp, createUnreachableDatabase, TEST_JWT_SECRET, TEST_NOW } from "../helpers/app";
import type { Queryable } from "../../src/repositories/bookingRepository";

function createFakeDatabase(rows: unknown[] = []): Queryable & {
  queries: { sql: string; params: unknown[] }[];
} {
  const fake = {
    queries: [] as { sql: string; params: unknown[] }[],
    query: jest.fn(
      async (sql: string, params: unknown[] = []): Promise<{ rows: unknown[]; rowCount: number }> => {
        fake.queries.push({ sql, params });
        return { rows, rowCount: rows.length };
      },
    ),
  };

  return fake as unknown as Queryable & { queries: { sql: string; params: unknown[] }[] };
}

const token = signAccessToken("11111111-1111-4111-8111-111111111111", TEST_JWT_SECRET);

describe("Routes des salles (sans base de données)", () => {
  it("TI60 liste les salles sans filtre", async () => {
    const db = createFakeDatabase([
      { id: "aaaa", name: "Salle Turing", capacity: 8, amenities: ["tableau"] },
    ]);
    const app = createTestApp({ db });

    const response = await request(app)
      .get("/api/rooms")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { id: "aaaa", name: "Salle Turing", capacity: 8, amenities: ["tableau"] },
    ]);
    expect(db.queries[0].params).toEqual([]);
    expect(db.queries[0].sql).not.toContain("WHERE");
  });

  it("TI61 transmet les filtres capacité et équipement en paramètres de requête SQL", async () => {
    const db = createFakeDatabase([]);
    const app = createTestApp({ db });

    const response = await request(app)
      .get("/api/rooms?minCapacity=12&amenity=vidéoprojecteur")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(db.queries[0].params).toEqual([12, "vidéoprojecteur"]);
  });

  it("TI62 refuse un filtre invalide avec 400 VALIDATION_ERROR", async () => {
    const app = createTestApp({ db: createFakeDatabase() });

    const response = await request(app)
      .get("/api/rooms?minCapacity=-3")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("TI66 refuse un créneau passé avec 400 SLOT_IN_PAST sans interroger la base", async () => {
    const db = createUnreachableDatabase();

    const response = await request(createTestApp({ db }))
      .get("/api/rooms")
      .query({ startAt: "2029-12-31T10:00:00Z", endAt: "2029-12-31T11:00:00Z" })
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("SLOT_IN_PAST");
    expect(db.query).not.toHaveBeenCalled();
  });

  it("TI63 renvoie un instant figé cohérent : l'horloge de test est bien injectée", () => {
    // Garde-fou documentaire : les tests de réservation dépendent de TEST_NOW.
    expect(TEST_NOW.toISOString()).toBe("2030-01-01T00:00:00.000Z");
  });
});
