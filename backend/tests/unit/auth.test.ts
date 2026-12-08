import { randomUUID } from "node:crypto";
import { signAccessToken, verifyAccessToken } from "../../src/auth/tokens";
import { getJwtSecret } from "../../src/config/auth";
import { generateTestSecret } from "../helpers/app";

const secret = generateTestSecret();

describe("Access tokens and JWT configuration", () => {
  it("TU42 returns the user id carried by a token it signed", () => {
    const userId = randomUUID();

    expect(verifyAccessToken(signAccessToken(userId, secret), secret)).toBe(userId);
  });

  it("TU43 rejects a JWT secret shorter than 32 characters", () => {
    expect(() => getJwtSecret({ JWT_SECRET: "too-short" })).toThrow(
      "JWT_SECRET must be at least 32 characters long.",
    );
  });
});
