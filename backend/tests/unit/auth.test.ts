import { randomUUID } from "node:crypto";
import { signAccessToken, verifyAccessToken } from "../../src/auth/tokens";
import { getJwtSecret } from "../../src/config/auth";
import { generateTestSecret } from "../helpers/app";

const secret = generateTestSecret();

describe("Jetons d'accès et configuration JWT", () => {
  it("TU42 renvoie l'identifiant utilisateur porté par un jeton qu'il a signé", () => {
    const userId = randomUUID();

    expect(verifyAccessToken(signAccessToken(userId, secret), secret)).toBe(userId);
  });

  it("TU43 refuse un secret JWT de moins de 32 caractères", () => {
    expect(() => getJwtSecret({ JWT_SECRET: "too-short" })).toThrow(
      "JWT_SECRET must be at least 32 characters long.",
    );
  });
});
