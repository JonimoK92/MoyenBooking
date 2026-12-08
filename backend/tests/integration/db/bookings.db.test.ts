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

// TEST_NOW is 2030-01-01T00:00:00Z, so every slot below is in the future.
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

describe("Booking a room (PostgreSQL test database)", () => {
  it("TI30 creates a booking for the authenticated user and returns it", async () => {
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

  it("TI31 refuses a booking that overlaps an existing one with 409", async () => {
    await book({ roomId, ...slot(10, 12) }).expect(201);

    const response = await book({ roomId, ...slot(11, 13) });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("SLOT_UNAVAILABLE");
    expect(await countActiveBookings()).toBe(1);
  });

  it("TI32 accepts an adjacent slot that starts exactly when the previous one ends", async () => {
    await book({ roomId, ...slot(10, 11) }).expect(201);

    const response = await book({ roomId, ...slot(11, 12) });

    expect(response.status).toBe(201);
    expect(await countActiveBookings()).toBe(2);
  });

  it("TI33 refuses a slot that fully contains an existing booking", async () => {
    await book({ roomId, ...slot(11, 12) }).expect(201);

    const response = await book({ roomId, ...slot(10, 13) });

    expect(response.status).toBe(409);
  });

  it("TI34 accepts the same slot in another room", async () => {
    const otherRoomId = await insertRoom(pool, "Salle Lovelace", 4);
    await book({ roomId, ...slot(10, 11) }).expect(201);

    const response = await book({ roomId: otherRoomId, ...slot(10, 11) });

    expect(response.status).toBe(201);
  });

  it("TI35 lets a cancelled booking free its slot", async () => {
    const first = await book({ roomId, ...slot(10, 11) }).expect(201);
    await pool.query("UPDATE bookings SET cancelled_at = now() WHERE id = $1", [first.body.id]);

    const response = await book({ roomId, ...slot(10, 11) });

    expect(response.status).toBe(201);
  });

  it("TI36 returns 404 for a room that does not exist", async () => {
    const response = await book({ roomId: randomUUID(), ...slot(10, 11) });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("ROOM_NOT_FOUND");
    expect(await countActiveBookings()).toBe(0);
  });

  it("TI37 refuses a slot in the past without storing it", async () => {
    const response = await book({
      roomId,
      startAt: "2029-12-31T10:00:00Z",
      endAt: "2029-12-31T11:00:00Z",
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("SLOT_IN_PAST");
    expect(await countActiveBookings()).toBe(0);
  });

  it("TI38 reports availability before and after a booking", async () => {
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

  it("TI39 accepts exactly one of 10 simultaneous requests for the same slot", async () => {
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
  });
});
