import request from "supertest";
import { createTestApp } from "../helpers/app";

describe("Sécurité des accès depuis un autre site (CORS)", () => {
  it("TS10 n'autorise jamais l'origine d'un site inconnu", async () => {
    const response = await request(createTestApp({ frontendOrigin: "http://localhost:5173" }))
      .get("/api/health")
      .set("Origin", "https://site-malveillant.example");

    // Le navigateur compare cette valeur à l'origine de la page : un autre site ne peut pas lire la réponse.
    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(response.headers["access-control-allow-credentials"]).toBeUndefined();
  });
});
