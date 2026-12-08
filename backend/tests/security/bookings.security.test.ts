import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { signAccessToken } from "../../src/auth/tokens";
import {
  createTestApp,
  createUnreachableDatabase,
  generateTestSecret,
  TEST_JWT_SECRET,
} from "../helpers/app";

const validBody = {
  roomId: randomUUID(),
  startAt: "2030-01-02T10:00:00Z",
  endAt: "2030-01-02T11:00:00Z",
};

function bearer(token: string) {
  return `Bearer ${token}`;
}

describe("Booking API security", () => {
  it("TS30 rejects a booking without an Authorization header before reaching the database", async () => {
    const db = createUnreachableDatabase();

    const response = await request(createTestApp({ db })).post("/api/bookings").send(validBody);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
    expect(db.query).not.toHaveBeenCalled();
  });

  it("TS31 rejects an authorization scheme other than Bearer", async () => {
    const response = await request(createTestApp())
      .post("/api/bookings")
      .auth("demo-user", generateTestSecret(), { type: "basic" })
      .send(validBody);

    expect(response.status).toBe(401);
  });

  it("TS32 rejects a token signed with another secret", async () => {
    const forged = signAccessToken(randomUUID(), generateTestSecret());

    const response = await request(createTestApp())
      .post("/api/bookings")
      .set("Authorization", bearer(forged))
      .send(validBody);

    expect(response.status).toBe(401);
  });

  it('TS33 rejects an unsigned token using the "none" algorithm', async () => {
    const unsigned = jwt.sign({ sub: randomUUID() }, "", { algorithm: "none" });

    const response = await request(createTestApp())
      .post("/api/bookings")
      .set("Authorization", bearer(unsigned))
      .send(validBody);

    expect(response.status).toBe(401);
  });

  it("TS34 rejects an expired token", async () => {
    const expired = jwt.sign(
      { sub: randomUUID(), exp: Math.floor(Date.now() / 1000) - 60 },
      TEST_JWT_SECRET,
      { algorithm: "HS256" },
    );

    const response = await request(createTestApp())
      .post("/api/bookings")
      .set("Authorization", bearer(expired))
      .send(validBody);

    expect(response.status).toBe(401);
  });

  it("TS35 rejects a correctly signed token whose subject is not a user id", async () => {
    const token = jwt.sign({ sub: "admin' OR '1'='1" }, TEST_JWT_SECRET, { algorithm: "HS256" });

    const response = await request(createTestApp())
      .post("/api/bookings")
      .set("Authorization", bearer(token))
      .send(validBody);

    expect(response.status).toBe(401);
  });

  it("TS36 refuses a userId in the body so nobody can book on behalf of another user", async () => {
    const db = createUnreachableDatabase();

    const response = await request(createTestApp({ db }))
      .post("/api/bookings")
      .set("Authorization", bearer(signAccessToken(randomUUID(), TEST_JWT_SECRET)))
      .send({ ...validBody, userId: randomUUID() });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(db.query).not.toHaveBeenCalled();
  });

  it("TS37 rejects an SQL injection attempt in roomId before reaching the database", async () => {
    const db = createUnreachableDatabase();

    const response = await request(createTestApp({ db }))
      .post("/api/bookings")
      .set("Authorization", bearer(signAccessToken(randomUUID(), TEST_JWT_SECRET)))
      .send({ ...validBody, roomId: "1'; DROP TABLE bookings; --" });

    expect(response.status).toBe(400);
    expect(db.query).not.toHaveBeenCalled();
  });

  it("TS38 rejects a request body larger than 10 kB", async () => {
    const response = await request(createTestApp())
      .post("/api/bookings")
      .set("Authorization", bearer(signAccessToken(randomUUID(), TEST_JWT_SECRET)))
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ ...validBody, padding: "x".repeat(20 * 1024) }));

    expect(response.status).toBe(413);
  });

  it("TS39 hides internal database errors behind a generic 500 response", async () => {
    const internalMessage = 'password authentication failed for user "moyenbooking_admin"';
    const db = { query: jest.fn().mockRejectedValue(new Error(internalMessage)) };
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await request(createTestApp({ db }))
      .post("/api/bookings")
      .set("Authorization", bearer(signAccessToken(randomUUID(), TEST_JWT_SECRET)))
      .send(validBody);

    consoleError.mockRestore();
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: "INTERNAL_ERROR", message: "Erreur interne du serveur." },
    });
    expect(response.text).not.toContain("moyenbooking_admin");
  });

  it("TS40 requires authentication to check a room's availability", async () => {
    const response = await request(createTestApp())
      .get("/api/bookings/availability")
      .query(validBody);

    expect(response.status).toBe(401);
  });
});
