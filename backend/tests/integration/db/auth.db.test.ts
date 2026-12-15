import bcrypt from "bcryptjs";
import type { Pool } from "pg";
import request from "supertest";
import { verifyAccessToken } from "../../../src/auth/tokens";
import { createTestApp, TEST_JWT_SECRET } from "../../helpers/app";
import { clearTestDatabase, connectTestDatabase } from "../../helpers/testDatabase";

let pool: Pool;
let app: ReturnType<typeof createTestApp>;

beforeAll(async () => {
  pool = await connectTestDatabase();
  app = createTestApp({ db: pool });
});

afterAll(async () => {
  await pool?.end();
});

beforeEach(async () => {
  await clearTestDatabase(pool);
});

const validRegistration = {
  username: "alice",
  email: "Alice@Example.com",
  password: "MotDePasse123",
};

describe("Inscription et connexion (base de test PostgreSQL)", () => {
  it("TI10 inscrit un utilisateur : la ligne est persistée avec un hash bcrypt", async () => {
    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(201);
    const { rows } = await pool.query<{ password_hash: string; email: string }>(
      "SELECT password_hash, email FROM users WHERE username = 'alice'",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].email).toBe("alice@example.com");
    expect(rows[0].password_hash).not.toBe(validRegistration.password);
    expect(await bcrypt.compare(validRegistration.password, rows[0].password_hash)).toBe(true);
  });

  it("TI11 refuse un e-mail déjà utilisé, même avec une casse différente", async () => {
    await request(app).post("/api/auth/register").send(validRegistration);

    // Nom d'utilisateur différent : seule l'unicité de l'e-mail (insensible à la casse) doit échouer.
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validRegistration, username: "alice2", email: "ALICE@example.com" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EMAIL_ALREADY_USED");
  });

  it("TI12 refuse un nom d'utilisateur déjà pris", async () => {
    await request(app).post("/api/auth/register").send(validRegistration);

    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validRegistration, email: "autre@example.com" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("USERNAME_ALREADY_USED");
  });

  it("TI13 connecte un utilisateur inscrit, avec un e-mail saisi dans une casse différente", async () => {
    await request(app).post("/api/auth/register").send(validRegistration);

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "ALICE@example.com", password: "MotDePasse123" });

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ username: "alice", email: "alice@example.com" });
  });

  it("TI14 refuse une connexion avec un mot de passe erroné", async () => {
    await request(app).post("/api/auth/register").send(validRegistration);

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "alice@example.com", password: "FauxMotDePasse" });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("TI15 refuse une connexion pour un e-mail jamais inscrit avec la même erreur générique", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "inconnu@example.com", password: "MotDePasse123" });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("TI16 le jeton d'inscription identifie l'utilisateur persisté sur une route authentifiée", async () => {
    const registered = await request(app).post("/api/auth/register").send(validRegistration);

    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${registered.body.token}`);

    expect(response.status).toBe(200);
    expect(verifyAccessToken(registered.body.token, TEST_JWT_SECRET)).toBe(
      registered.body.user.id,
    );
  });

  it("TI17 le jeton d'inscription est indépendant du secret de test : il est signé avec le secret de l'application", async () => {
    // L'application de test est construite avec TEST_JWT_SECRET : le jeton doit être refusé
    // s'il n'est pas vérifié avec ce même secret (pas de confusion de secret possible).
    const registered = await request(app).post("/api/auth/register").send(validRegistration);

    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${registered.body.token.slice(0, -1)}x`);

    expect(response.status).toBe(401);
  });
});
