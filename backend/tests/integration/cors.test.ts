import request from "supertest";
import { createTestApp } from "../helpers/app";

const FRONTEND_ORIGIN = "http://localhost:5173";

describe("Accès à l'API depuis l'interface (CORS)", () => {
  it("TI18 accepte la requête préliminaire du navigateur sur une route authentifiée", async () => {
    const response = await request(createTestApp({ frontendOrigin: FRONTEND_ORIGIN }))
      .options("/api/bookings/11111111-1111-4111-8111-111111111111")
      .set("Origin", FRONTEND_ORIGIN)
      .set("Access-Control-Request-Method", "DELETE")
      .set("Access-Control-Request-Headers", "authorization");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(FRONTEND_ORIGIN);
    expect(response.headers["access-control-allow-methods"]).toContain("DELETE");
    expect(response.headers["access-control-allow-headers"]).toMatch(/Authorization/i);
    expect(response.headers["access-control-allow-headers"]).toMatch(/Content-Type/i);
  });

  it("TI19 laisse l'interface lire les réponses d'erreur", async () => {
    const response = await request(createTestApp({ frontendOrigin: FRONTEND_ORIGIN }))
      .get("/api/rooms")
      .set("Origin", FRONTEND_ORIGIN);

    expect(response.status).toBe(401);
    expect(response.headers["access-control-allow-origin"]).toBe(FRONTEND_ORIGIN);
  });
});
