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

describe("Sécurité de l'API de réservation", () => {
  it("TS30 refuse une réservation sans en-tête Authorization avant d'atteindre la base", async () => {
    const db = createUnreachableDatabase();

    const response = await request(createTestApp({ db })).post("/api/bookings").send(validBody);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
    expect(db.query).not.toHaveBeenCalled();
  });

  it("TS31 refuse un schéma d'autorisation autre que Bearer", async () => {
    const response = await request(createTestApp())
      .post("/api/bookings")
      .auth("demo-user", generateTestSecret(), { type: "basic" })
      .send(validBody);

    expect(response.status).toBe(401);
  });

  it("TS32 refuse un jeton signé avec un autre secret", async () => {
    const forged = signAccessToken(randomUUID(), generateTestSecret());

    const response = await request(createTestApp())
      .post("/api/bookings")
      .set("Authorization", bearer(forged))
      .send(validBody);

    expect(response.status).toBe(401);
  });

  it('TS33 refuse un jeton non signé utilisant l\'algorithme "none"', async () => {
    const unsigned = jwt.sign({ sub: randomUUID() }, "", { algorithm: "none" });

    const response = await request(createTestApp())
      .post("/api/bookings")
      .set("Authorization", bearer(unsigned))
      .send(validBody);

    expect(response.status).toBe(401);
  });

  it("TS34 refuse un jeton expiré", async () => {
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

  it("TS35 refuse un jeton bien signé dont le sujet n'est pas un identifiant utilisateur", async () => {
    const token = jwt.sign({ sub: "admin' OR '1'='1" }, TEST_JWT_SECRET, { algorithm: "HS256" });

    const response = await request(createTestApp())
      .post("/api/bookings")
      .set("Authorization", bearer(token))
      .send(validBody);

    expect(response.status).toBe(401);
  });

  it("TS36 refuse un userId dans le corps pour que personne ne réserve à la place d'un autre", async () => {
    const db = createUnreachableDatabase();

    const response = await request(createTestApp({ db }))
      .post("/api/bookings")
      .set("Authorization", bearer(signAccessToken(randomUUID(), TEST_JWT_SECRET)))
      .send({ ...validBody, userId: randomUUID() });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(db.query).not.toHaveBeenCalled();
  });

  it("TS37 refuse une tentative d'injection SQL dans roomId avant d'atteindre la base", async () => {
    const db = createUnreachableDatabase();

    const response = await request(createTestApp({ db }))
      .post("/api/bookings")
      .set("Authorization", bearer(signAccessToken(randomUUID(), TEST_JWT_SECRET)))
      .send({ ...validBody, roomId: "1'; DROP TABLE bookings; --" });

    expect(response.status).toBe(400);
    expect(db.query).not.toHaveBeenCalled();
  });

  it("TS38 refuse un corps de requête de plus de 10 ko", async () => {
    const response = await request(createTestApp())
      .post("/api/bookings")
      .set("Authorization", bearer(signAccessToken(randomUUID(), TEST_JWT_SECRET)))
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ ...validBody, padding: "x".repeat(20 * 1024) }));

    expect(response.status).toBe(413);
  });

  it("TS39 masque les erreurs internes de la base derrière une réponse 500 générique", async () => {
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

  it("TS40 exige une authentification pour vérifier la disponibilité d'une salle", async () => {
    const response = await request(createTestApp())
      .get("/api/bookings/availability")
      .query(validBody);

    expect(response.status).toBe(401);
  });

  it("TS41 exige une authentification pour lister ses réservations", async () => {
    const db = createUnreachableDatabase();

    const response = await request(createTestApp({ db })).get("/api/bookings/me");

    expect(response.status).toBe(401);
    expect(db.query).not.toHaveBeenCalled();
  });

  it("TS42 exige une authentification pour annuler une réservation", async () => {
    const db = createUnreachableDatabase();

    const response = await request(createTestApp({ db })).delete(`/api/bookings/${randomUUID()}`);

    expect(response.status).toBe(401);
    expect(db.query).not.toHaveBeenCalled();
  });

  it("TS43 refuse un identifiant de réservation non UUID avant d'atteindre la base", async () => {
    const db = createUnreachableDatabase();

    const response = await request(createTestApp({ db }))
      .delete("/api/bookings/1%20OR%201=1")
      .set("Authorization", bearer(signAccessToken(randomUUID(), TEST_JWT_SECRET)));

    expect(response.status).toBe(400);
    expect(db.query).not.toHaveBeenCalled();
  });
});
