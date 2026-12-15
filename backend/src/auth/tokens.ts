import jwt from "jsonwebtoken";
import { z } from "zod";

const ALGORITHM = "HS256";
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;

const accessTokenPayloadSchema = z.object({ sub: z.uuid() });

/** Signe un jeton d'accès de courte durée dont le sujet (sub) est l'identifiant de l'utilisateur. */
export function signAccessToken(userId: string, secret: string): string {
  return jwt.sign({}, secret, {
    algorithm: ALGORITHM,
    subject: userId,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });
}

/**
 * Renvoie l'identifiant de l'utilisateur porté par un jeton valide, ou null si le jeton est
 * malformé, expiré, signé avec un autre secret ou algorithme, ou sans sujet valide.
 */
export function verifyAccessToken(token: string, secret: string): string | null {
  try {
    // Imposer l'algorithme rejette les jetons "none" et les attaques par confusion d'algorithme.
    const payload = jwt.verify(token, secret, { algorithms: [ALGORITHM] });
    const parsed = accessTokenPayloadSchema.safeParse(payload);
    return parsed.success ? parsed.data.sub : null;
  } catch {
    return null;
  }
}
