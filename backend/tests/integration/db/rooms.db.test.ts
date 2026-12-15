import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Pool } from "pg";
import request from "supertest";
import { signAccessToken } from "../../../src/auth/tokens";
import { createTestApp, TEST_JWT_SECRET } from "../../helpers/app";
import { clearTestDatabase, connectTestDatabase } from "../../helpers/testDatabase";

const seedPath = path.resolve(__dirname, "../../../db/seed.sql");
const token = signAccessToken("11111111-1111-4111-8111-111111111111", TEST_JWT_SECRET);

let pool: Pool;

async function seedRooms(): Promise<void> {
  await pool.query(await readFile(seedPath, "utf8"));
}

function listRooms(query: Record<string, string> = {}) {
  return request(createTestApp({ db: pool }))
    .get("/api/rooms")
    .query(query)
    .set("Authorization", `Bearer ${token}`);
}

beforeAll(async () => {
  pool = await connectTestDatabase();
});

afterAll(async () => {
  await pool?.end();
});

beforeEach(async () => {
  await clearTestDatabase(pool);
});

describe("Salles de départ et filtres (base de test PostgreSQL)", () => {
  it("TI64 ajoute les salles de départ sans doublon ni modification des salles existantes", async () => {
    await seedRooms();
    await pool.query("UPDATE rooms SET capacity = 99 WHERE name = 'Salle Turing'");
    const before = await listRooms();

    await seedRooms();
    const after = await listRooms();

    expect(after.status).toBe(200);
    expect(after.body.length).toBeGreaterThan(0);
    expect(after.body).toEqual(before.body);
  });

  it("TI65 ne renvoie que les salles qui respectent la capacité et l'équipement demandés", async () => {
    await pool.query(
      `INSERT INTO rooms (name, capacity, amenities) VALUES
         ('Grande équipée', 12, '{vidéoprojecteur}'),
         ('Grande sans équipement', 20, '{}'),
         ('Petite équipée', 11, '{vidéoprojecteur}')`,
    );

    const response = await listRooms({ minCapacity: "12", amenity: "vidéoprojecteur" });

    expect(response.status).toBe(200);
    expect(response.body.map((room: { name: string }) => room.name)).toEqual(["Grande équipée"]);
  });
});
