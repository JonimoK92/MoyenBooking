import { getFrontendOrigin } from "../../src/config/cors";

describe("Configuration de l'origine de l'interface", () => {
  it("TU23 utilise l'adresse de développement de Vite par défaut", () => {
    expect(getFrontendOrigin({})).toBe("http://localhost:5173");
  });

  it("TU24 ne garde que l'origine de FRONTEND_URL, sans barre finale ni chemin", () => {
    expect(getFrontendOrigin({ FRONTEND_URL: "https://salles.example.test/accueil/" })).toBe(
      "https://salles.example.test",
    );
  });

  it("TU25 refuse une adresse FRONTEND_URL invalide ou non HTTP", () => {
    expect(() => getFrontendOrigin({ FRONTEND_URL: "*" })).toThrow("FRONTEND_URL");
    expect(() => getFrontendOrigin({ FRONTEND_URL: "ftp://example.test" })).toThrow("FRONTEND_URL");
  });
});
