import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Pool } from "pg";
import request from "supertest";
import { signAccessToken } from "../../../src/auth/tokens";
import { createTestApp, TEST_JWT_SECRET } from "../../helpers/app";
import { clearTestDatabase, connectTestDatabase, insertRoom, insertUser } from "../../helpers/testDatabase";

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

const SLOT = { startAt: "2030-01-02T10:00:00Z", endAt: "2030-01-02T11:00:00Z" };

async function insertBooking(
  userId: string,
  roomId: string,
  startAt: string,
  endAt: string,
  cancelled = false,
): Promise<void> {
  await pool.query(
    `INSERT INTO bookings (user_id, room_id, start_at, end_at, cancelled_at)
     VALUES ($1, $2, $3, $4, CASE WHEN $5 THEN now() END)`,
    [userId, roomId, startAt, endAt, cancelled],
  );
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

describe("Disponibilité des salles sur un créneau (base de test PostgreSQL)", () => {
  it("TI67 marque occupée une salle dont une réservation active chevauche le créneau", async () => {
    const userId = await insertUser(pool, "alice");
    const occupied = await insertRoom(pool, "A occupée");
    const cancelled = await insertRoom(pool, "B annulée");
    const adjacent = await insertRoom(pool, "C créneaux adjacents");
    await insertRoom(pool, "D libre");
    await insertBooking(userId, occupied, "2030-01-02T10:30:00Z", "2030-01-02T12:00:00Z");
    await insertBooking(userId, cancelled, SLOT.startAt, SLOT.endAt, true);
    await insertBooking(userId, adjacent, "2030-01-02T09:00:00Z", SLOT.startAt);
    await insertBooking(userId, adjacent, SLOT.endAt, "2030-01-02T12:00:00Z");

    const response = await listRooms(SLOT);

    expect(response.status).toBe(200);
    expect(
      response.body.map((room: { name: string; available: boolean }) => [room.name, room.available]),
    ).toEqual([
      ["A occupée", false],
      ["B annulée", true],
      ["C créneaux adjacents", true],
      ["D libre", true],
    ]);
  });

  it("TI68 combine le créneau avec les filtres de capacité et d'équipement", async () => {
    await seedRooms();

    const response = await listRooms({ ...SLOT, minCapacity: "12", amenity: "tableau blanc" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      expect.objectContaining({ name: "Salle Grace Hopper", available: true }),
    ]);
  });

  it("TS62 indique qu'une salle est occupée sans révéler qui l'a réservée ni quand", async () => {
    const userId = await insertUser(pool, "alice");
    const roomId = await insertRoom(pool, "Salle réservée");
    await insertBooking(userId, roomId, SLOT.startAt, SLOT.endAt);

    const response = await listRooms(SLOT);

    expect(response.body).toEqual([
      { id: roomId, name: "Salle réservée", capacity: 10, amenities: [], available: false },
    ]);
  });
});
