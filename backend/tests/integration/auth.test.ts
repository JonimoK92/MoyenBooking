import type { Pool } from "pg";
import request from "supertest";
import { verifyAccessToken } from "../../src/auth/tokens";
import { createTestApp, TEST_JWT_SECRET } from "../helpers/app";
import type { Queryable } from "../../src/repositories/bookingRepository";

interface FakeQuery {
  sql: string;
  params: unknown[];
}

/** Base factice enregistrant chaque requête et renvoyant les lignes programmées par le test. */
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
  password_hash: "$2a$10$C6UzMDM.H6dfI/f/IKcEeO7ZBlbXpVIWluF92SYFVlXzDwukLAZ2W",
};

const validRegistration = {
  username: "alice",
  email: "alice@example.com",
  password: "MotDePasse123",
};

describe("Routes d'authentification (sans base de données)", () => {
  it("TI02 inscrit un utilisateur et renvoie 201 avec un jeton et son profil", async () => {
    const db = createFakeDatabase();
    db.nextRows = [createdUserRow];
    const app = createTestApp({ db });

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({
      id: createdUserRow.id,
      username: "alice",
      email: "alice@example.com",
    });
    expect(verifyAccessToken(response.body.token, TEST_JWT_SECRET)).toBe(createdUserRow.id);
    expect(db.queries[0].params).toEqual([
      "alice",
      "alice@example.com",
      expect.stringMatching(/^\$2/),
    ]);
  });

  it("TI03 refuse un corps invalide avec 400 VALIDATION_ERROR et le détail des champs", async () => {
    const app = createTestApp({ db: createFakeDatabase() });

    const response = await request(app)
      .post("/api/auth/register")
      .send({ username: "a", email: "invalide", password: "court" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    const paths = response.body.error.details.map((detail: { path: string }) => detail.path);
    expect(paths).toEqual(expect.arrayContaining(["username", "email", "password"]));
  });

  it("TI04 refuse un e-mail déjà utilisé avec 409 EMAIL_ALREADY_USED", async () => {
    const db = createFakeDatabase();
    // Le repository convertit l'erreur 23505 ; on simule via une requête qui rejette.
    (db.query as jest.Mock).mockRejectedValueOnce(
      Object.assign(new Error("duplicate key"), { code: "23505", constraint: "users_email_lower_unique" }),
    );
    const app = createTestApp({ db });

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EMAIL_ALREADY_USED");
  });

  it("TI05 refuse un nom d'utilisateur déjà pris avec 409 USERNAME_ALREADY_USED", async () => {
    const db = createFakeDatabase();
    (db.query as jest.Mock).mockRejectedValueOnce(
      Object.assign(new Error("duplicate key"), { code: "23505", constraint: "users_username_key" }),
    );
    const app = createTestApp({ db });

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("USERNAME_ALREADY_USED");
  });

  it("TI06 connecte un utilisateur avec le bon mot de passe grâce à un vrai hash bcrypt", async () => {
    const { hashPassword } = await import("../../src/auth/passwords");
    const db = createFakeDatabase();
    db.nextRows = [{ ...createdUserRow, password_hash: await hashPassword("MotDePasse123") }];
    const app = createTestApp({ db });

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "alice@example.com", password: "MotDePasse123" });

    expect(response.status).toBe(200);
    expect(verifyAccessToken(response.body.token, TEST_JWT_SECRET)).toBe(createdUserRow.id);
  });

  it("TI07 refuse des identifiants erronés avec 401 INVALID_CREDENTIALS", async () => {
    const { hashPassword } = await import("../../src/auth/passwords");
    const db = createFakeDatabase();
    db.nextRows = [{ ...createdUserRow, password_hash: await hashPassword("MotDePasse123") }];
    const app = createTestApp({ db });

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "alice@example.com", password: "AutreMotDePasse" });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("TI08 le jeton obtenu à l'inscription permet d'accéder aux routes authentifiées", async () => {
    const db = createFakeDatabase();
    db.nextRows = [createdUserRow]; // INSERT de l'inscription
    const app = createTestApp({ db });

    const registration = await request(app).post("/api/auth/register").send(validRegistration);
    db.nextRows = []; // SELECT des réservations : liste vide
    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${registration.body.token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("TI09 refuse un corps JSON malformé avec une erreur de requête propre", async () => {
    const app = createTestApp({ db: createFakeDatabase() });

    const response = await request(app)
      .post("/api/auth/register")
      .set("Content-Type", "application/json")
      .send("{invalid json");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_REQUEST");
  });
});
