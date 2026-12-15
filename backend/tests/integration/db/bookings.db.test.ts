import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import request from "supertest";
import { signAccessToken } from "../../../src/auth/tokens";
import { createTestApp, TEST_JWT_SECRET } from "../../helpers/app";
import {
  clearTestDatabase,
  connectTestDatabase,
  insertRoom,
  insertUser,
} from "../../helpers/testDatabase";

// TEST_NOW vaut 2030-01-01T00:00:00Z : tous les créneaux ci-dessous sont dans le futur.
const slot = (startHour: number, endHour: number) => ({
  startAt: `2030-01-02T${String(startHour).padStart(2, "0")}:00:00.000Z`,
  endAt: `2030-01-02T${String(endHour).padStart(2, "0")}:00:00.000Z`,
});

let pool: Pool;
let app: ReturnType<typeof createTestApp>;
let userId: string;
let token: string;
let roomId: string;

beforeAll(async () => {
  pool = await connectTestDatabase();
  app = createTestApp({ db: pool });
});

afterAll(async () => {
  await pool?.end();
});

beforeEach(async () => {
  await clearTestDatabase(pool);
  userId = await insertUser(pool, "alice");
  token = signAccessToken(userId, TEST_JWT_SECRET);
  roomId = await insertRoom(pool, "Salle Turing", 8);
});

function book(body: object, bearerToken = token) {
  return request(app)
    .post("/api/bookings")
    .set("Authorization", `Bearer ${bearerToken}`)
    .send(body);
}

async function countActiveBookings(): Promise<number> {
  const { rows } = await pool.query<{ count: string }>(
    "SELECT count(*) FROM bookings WHERE cancelled_at IS NULL",
  );
  return Number(rows[0].count);
}

describe("Réserver une salle (base de test PostgreSQL)", () => {
  it("TI30 crée une réservation pour l'utilisateur connecté et la renvoie", async () => {
    const response = await book({ roomId, ...slot(10, 11) });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      roomId,
      roomName: "Salle Turing",
      ...slot(10, 11),
    });
    expect(response.body).not.toHaveProperty("userId");

    const { rows } = await pool.query("SELECT user_id FROM bookings WHERE id = $1", [
      response.body.id,
    ]);
    expect(rows).toEqual([{ user_id: userId }]);
  });

  it("TI31 refuse en 409 une réservation qui chevauche une réservation existante", async () => {
    await book({ roomId, ...slot(10, 12) }).expect(201);

    const response = await book({ roomId, ...slot(11, 13) });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("SLOT_UNAVAILABLE");
    expect(await countActiveBookings()).toBe(1);
  });

  it("TI32 accepte un créneau adjacent qui commence exactement à la fin du précédent", async () => {
    await book({ roomId, ...slot(10, 11) }).expect(201);

    const response = await book({ roomId, ...slot(11, 12) });

    expect(response.status).toBe(201);
    expect(await countActiveBookings()).toBe(2);
  });

  it("TI33 refuse un créneau qui englobe entièrement une réservation existante", async () => {
    await book({ roomId, ...slot(11, 12) }).expect(201);

    const response = await book({ roomId, ...slot(10, 13) });

    expect(response.status).toBe(409);
  });

  it("TI34 accepte le même créneau dans une autre salle", async () => {
    const otherRoomId = await insertRoom(pool, "Salle Lovelace", 4);
    await book({ roomId, ...slot(10, 11) }).expect(201);

    const response = await book({ roomId: otherRoomId, ...slot(10, 11) });

    expect(response.status).toBe(201);
  });

  it("TI35 libère le créneau d'une réservation annulée", async () => {
    const first = await book({ roomId, ...slot(10, 11) }).expect(201);
    await pool.query("UPDATE bookings SET cancelled_at = now() WHERE id = $1", [first.body.id]);

    const response = await book({ roomId, ...slot(10, 11) });

    expect(response.status).toBe(201);
  });

  it("TI36 renvoie 404 pour une salle inexistante", async () => {
    const response = await book({ roomId: randomUUID(), ...slot(10, 11) });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("ROOM_NOT_FOUND");
    expect(await countActiveBookings()).toBe(0);
  });

  it("TI37 refuse un créneau passé sans l'enregistrer", async () => {
    const response = await book({
      roomId,
      startAt: "2029-12-31T10:00:00Z",
      endAt: "2029-12-31T11:00:00Z",
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("SLOT_IN_PAST");
    expect(await countActiveBookings()).toBe(0);
  });

  it("TI38 indique la disponibilité avant et après une réservation", async () => {
    const check = () =>
      request(app)
        .get("/api/bookings/availability")
        .set("Authorization", `Bearer ${token}`)
        .query({ roomId, ...slot(10, 11) });

    const before = await check();
    await book({ roomId, ...slot(10, 11) }).expect(201);
    const after = await check();

    expect(before.status).toBe(200);
    expect(before.body.available).toBe(true);
    expect(after.body.available).toBe(false);
  });

  // Dix allers-retours HTTP + SQL simultanés sur un seul pool : le délai par défaut de Jest (5 s)
  // est dépassé quand les suites tournent ensemble ; ce test de concurrence en demande davantage.
  it(
    "TI39 n'accepte qu'une seule de 10 demandes simultanées sur le même créneau",
    async () => {
      const otherUsers = await Promise.all(
        Array.from({ length: 9 }, (_, index) => insertUser(pool, `user${index}`)),
      );
      const tokens = [token, ...otherUsers.map((id) => signAccessToken(id, TEST_JWT_SECRET))];

      const responses = await Promise.all(
        tokens.map((bearerToken) => book({ roomId, ...slot(10, 11) }, bearerToken)),
      );
      const statuses = responses.map((response) => response.status).sort();

      expect(statuses).toEqual([201, 409, 409, 409, 409, 409, 409, 409, 409, 409]);
      expect(await countActiveBookings()).toBe(1);
    },
    15_000,
  );
});
