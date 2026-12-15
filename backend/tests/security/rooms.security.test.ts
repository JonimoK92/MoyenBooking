import request from "supertest";
import { createTestApp } from "../helpers/app";
import { createUnreachableDatabase } from "../helpers/app";

describe("Sécurité des routes de salles", () => {
  it("TS60 exige une authentification pour lister les salles", async () => {
    const app = createTestApp({ db: createUnreachableDatabase() });

    const response = await request(app).get("/api/rooms");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("TS61 refuse un jeton invalide sur la liste des salles", async () => {
    const app = createTestApp({ db: createUnreachableDatabase() });

    const response = await request(app)
      .get("/api/rooms")
      .set("Authorization", "Bearer jeton.falsifie.signe");

    expect(response.status).toBe(401);
  });
});
