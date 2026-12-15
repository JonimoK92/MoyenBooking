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

// TEST_NOW vaut 2030-01-01T00:00:00Z.
const futureSlot = (startHour: number, endHour: number) => ({
  startAt: `2030-01-02T${String(startHour).padStart(2, "0")}:00:00.000Z`,
  endAt: `2030-01-02T${String(endHour).padStart(2, "0")}:00:00.000Z`,
});

let pool: Pool;
let app: ReturnType<typeof createTestApp>;
let aliceId: string;
let aliceToken: string;
let bobToken: string;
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
  aliceId = await insertUser(pool, "alice");
  aliceToken = signAccessToken(aliceId, TEST_JWT_SECRET);
  bobToken = signAccessToken(await insertUser(pool, "bob"), TEST_JWT_SECRET);
  roomId = await insertRoom(pool, "Salle Turing", 8);
});

function book(token: string, slot: { startAt: string; endAt: string }) {
  return request(app)
    .post("/api/bookings")
    .set("Authorization", `Bearer ${token}`)
    .send({ roomId, ...slot })
    .expect(201);
}

function listMine(token: string) {
  return request(app).get("/api/bookings/me").set("Authorization", `Bearer ${token}`);
}

function cancel(token: string, bookingId: string) {
  return request(app).delete(`/api/bookings/${bookingId}`).set("Authorization", `Bearer ${token}`);
}

/** L'API refuse les créneaux passés : ces réservations sont donc insérées directement en base. */
async function insertPastBooking(userId: string): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO bookings (user_id, room_id, start_at, end_at)
     VALUES ($1, $2, '2029-12-31T10:00:00Z', '2029-12-31T11:00:00Z') RETURNING id`,
    [userId, roomId],
  );
  return rows[0].id;
}

describe("Consulter et annuler ses réservations (base de test PostgreSQL)", () => {
  it("TI40 renvoie une liste vide à un utilisateur sans réservation", async () => {
    const response = await listMine(aliceToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("TI41 liste les réservations passées et à venir avec salle, créneau et statut, les plus récentes d'abord", async () => {
    await insertPastBooking(aliceId);
    await book(aliceToken, futureSlot(10, 11));

    const response = await listMine(aliceToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      expect.objectContaining({
        roomName: "Salle Turing",
        ...futureSlot(10, 11),
        status: "upcoming",
        cancelledAt: null,
      }),
      expect.objectContaining({
        roomName: "Salle Turing",
        startAt: "2029-12-31T10:00:00.000Z",
        endAt: "2029-12-31T11:00:00.000Z",
        status: "past",
      }),
    ]);
  });

  it("TI42 annule une réservation à venir, la garde dans l'historique et libère le créneau", async () => {
    const created = await book(aliceToken, futureSlot(10, 11));

    const response = await cancel(aliceToken, created.body.id);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: created.body.id, status: "cancelled" });
    expect(response.body.cancelledAt).toBe("2030-01-01T00:00:00.000Z");

    const history = await listMine(aliceToken);
    expect(history.body).toEqual([expect.objectContaining({ status: "cancelled" })]);
    await book(bobToken, futureSlot(10, 11));
  });

  it("TI43 refuse en 409 d'annuler deux fois la même réservation", async () => {
    const created = await book(aliceToken, futureSlot(10, 11));
    await cancel(aliceToken, created.body.id).expect(200);

    const response = await cancel(aliceToken, created.body.id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("BOOKING_ALREADY_CANCELLED");
  });

  it("TI44 refuse en 409 d'annuler une réservation passée", async () => {
    const pastBookingId = await insertPastBooking(aliceId);

    const response = await cancel(aliceToken, pastBookingId);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("BOOKING_ALREADY_STARTED");
  });

  it("TI45 renvoie 404 pour l'annulation d'une réservation inexistante", async () => {
    const response = await cancel(aliceToken, randomUUID());

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("BOOKING_NOT_FOUND");
  });

  it("TI46 ne laisse réussir qu'une seule de 5 annulations simultanées de la même réservation", async () => {
    const created = await book(aliceToken, futureSlot(10, 11));

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => cancel(aliceToken, created.body.id)),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409, 409, 409, 409]);
  });
});

describe("Propriété des réservations (base de test PostgreSQL)", () => {
  it("TS44 empêche d'annuler la réservation d'un autre utilisateur sans révéler son existence", async () => {
    const created = await book(aliceToken, futureSlot(10, 11));

    const response = await cancel(bobToken, created.body.id);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("BOOKING_NOT_FOUND");
    const { rows } = await pool.query("SELECT cancelled_at FROM bookings WHERE id = $1", [
      created.body.id,
    ]);
    expect(rows).toEqual([{ cancelled_at: null }]);
  });

  it("TS45 ne liste jamais les réservations d'un autre utilisateur", async () => {
    await book(aliceToken, futureSlot(10, 11));

    const response = await listMine(bobToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});
