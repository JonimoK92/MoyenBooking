import bcrypt from "bcryptjs";
import type { Pool } from "pg";
import request from "supertest";
import { verifyAccessToken } from "../../src/auth/tokens";
import { createTestApp, TEST_JWT_SECRET } from "../helpers/app";
import type { Queryable } from "../../src/repositories/bookingRepository";

interface FakeQuery {
  sql: string;
  params: unknown[];
}

function createFakeDatabase(): Queryable & { queries: FakeQuery[]; nextRows: unknown[] } {
  const fake = {
    queries: [] as FakeQuery[],
    nextRows: [] as unknown[],
    query: jest.fn(
      async (sql: string, params: unknown[] = []): Promise<{ rows: unknown[]; rowCount: number }> => {
        fake.queries.push({ sql, params });
        const rows: unknown[] = fake.nextRows;
        fake.nextRows = [];
        return { rows, rowCount: rows.length };
      },
    ),
  };

  return fake as unknown as Queryable & { queries: FakeQuery[]; nextRows: unknown[] };
}

const createdUserRow = {
  id: "11111111-1111-4111-8111-111111111111",
  username: "alice",
  email: "alice@example.com",
  password_hash: "sera-remplace-par-un-vrai-hash",
};

const validRegistration = {
  username: "alice",
  email: "alice@example.com",
  password: "MotDePasse123",
};

describe("Sécurité de l'authentification", () => {
  it("TS01 ne renvoie jamais le hash du mot de passe dans les réponses d'inscription et de connexion", async () => {
    const { hashPassword } = await import("../../src/auth/passwords");
    const realHash = await hashPassword("MotDePasse123");

    const registerDb = createFakeDatabase();
    registerDb.nextRows = [{ ...createdUserRow, password_hash: realHash }];
    const app = createTestApp({ db: registerDb });

    const registered = await request(app).post("/api/auth/register").send(validRegistration);
    expect(registered.status).toBe(201);
    expect(JSON.stringify(registered.body)).not.toContain(realHash);
    expect(JSON.stringify(registered.body)).not.toContain("password");

    const loginDb = createFakeDatabase();
    loginDb.nextRows = [{ ...createdUserRow, password_hash: realHash }];
    const loginApp = createTestApp({ db: loginDb });

    const login = await request(loginApp)
      .post("/api/auth/login")
      .send({ email: "alice@example.com", password: "MotDePasse123" });
    expect(login.status).toBe(200);
    expect(JSON.stringify(login.body)).not.toContain(realHash);
  });

  it("TS02 répond de façon identique pour un e-mail inconnu et un mot de passe erroné", async () => {
    const { hashPassword } = await import("../../src/auth/passwords");
    const app = createTestApp({ db: createFakeDatabase() });

    // E-mail inconnu : la base ne renvoie aucune ligne.
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "inconnu@example.com", password: "MotDePasse123" });

    // Mot de passe erroné : la base renvoie l'utilisateur avec son vrai hash.
    const wrongPasswordDb = createFakeDatabase();
    wrongPasswordDb.nextRows = [
      { ...createdUserRow, password_hash: await hashPassword("MotDePasse123") },
    ];
    const wrongPasswordApp = createTestApp({ db: wrongPasswordDb });
    const wrongPassword = await request(wrongPasswordApp)
      .post("/api/auth/login")
      .send({ email: "alice@example.com", password: "FauxMotDePasse" });

    expect(unknownEmail.status).toBe(wrongPassword.status);
    expect(unknownEmail.body.error).toEqual(wrongPassword.body.error);
  });

  it("TS03 stocke un hash bcrypt et jamais le mot de passe en clair", async () => {
    const db = createFakeDatabase();
    const app = createTestApp({ db });

    await request(app).post("/api/auth/register").send(validRegistration);

    const inserts = db.queries.filter(({ sql }) => sql.includes("INSERT INTO users"));
    expect(inserts).toHaveLength(1);
    const [, , storedHash] = inserts[0].params;
    expect(storedHash).not.toBe(validRegistration.password);
    expect(String(storedHash)).toMatch(/^\$2[aby]\$/);
    expect(await bcrypt.compare(validRegistration.password, String(storedHash))).toBe(true);
  });

  it("TS04 refuse côté serveur un mot de passe trop court, même sans validation client", async () => {
    const app = createTestApp({ db: createFakeDatabase() });

    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validRegistration, password: "court7" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("TS05 produit un jeton HS256 dont le sujet est l'identifiant renvoyé", async () => {
    const { hashPassword } = await import("../../src/auth/passwords");
    const db = createFakeDatabase();
    db.nextRows = [{ ...createdUserRow, password_hash: await hashPassword("MotDePasse123") }];
    const app = createTestApp({ db });

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "alice@example.com", password: "MotDePasse123" });

    expect(verifyAccessToken(response.body.token, TEST_JWT_SECRET)).toBe(createdUserRow.id);
  });

  it("TS06 refuse un jeton falsifié (sujet modifié) sur une route authentifiée", async () => {
    const { signAccessToken } = await import("../../src/auth/tokens");
    const forgedToken = signAccessToken("22222222-2222-4222-8222-222222222222", TEST_JWT_SECRET);
    // Jeton valide mais signé pour un autre identifiant : un client ne peut pas choisir son identité.
    const tampered = forgedToken.slice(0, forgedToken.lastIndexOf(".")) + ".FAUSSESIGNATURE";
    const app = createTestApp({ db: createFakeDatabase() });

    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${tampered}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("TS07 neutralise une tentative d'injection SQL dans l'e-mail sans erreur 500", async () => {
    const db = createFakeDatabase();
    const app = createTestApp({ db });

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "' OR '1'='1' --@example.com", password: "MotDePasse123" });

    // La charge est rejetée par la validation (400) avant d'atteindre la base ; jamais de 500.
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(db.queries).toHaveLength(0);
  });

  it("TS08 refuse un corps de plus de 10 ko", async () => {
    const app = createTestApp({ db: createFakeDatabase() });

    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validRegistration, username: "a".repeat(11_000) });

    expect([413, 400]).toContain(response.status);
  });

  it("TS09 hache avec un coût bcrypt d'au moins 10", async () => {
    const { hashPassword } = await import("../../src/auth/passwords");
    const hash = await hashPassword("MotDePasse123");
    const cost = Number(hash.split("$")[2]);

    expect(cost).toBeGreaterThanOrEqual(10);
  });
});
