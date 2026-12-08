import jwt from "jsonwebtoken";
import { z } from "zod";

const ALGORITHM = "HS256";
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;

const accessTokenPayloadSchema = z.object({ sub: z.uuid() });

/** Signs a short-lived access token whose subject is the user id. */
export function signAccessToken(userId: string, secret: string): string {
  return jwt.sign({}, secret, {
    algorithm: ALGORITHM,
    subject: userId,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });
}

/**
 * Returns the user id carried by a valid access token, or null when the token is
 * malformed, expired, signed with another secret or algorithm, or has no valid subject.
 */
export function verifyAccessToken(token: string, secret: string): string | null {
  try {
    // Pinning the algorithm rejects "none" and algorithm-confusion tokens.
    const payload = jwt.verify(token, secret, { algorithms: [ALGORITHM] });
    const parsed = accessTokenPayloadSchema.safeParse(payload);
    return parsed.success ? parsed.data.sub : null;
  } catch {
    return null;
  }
}
