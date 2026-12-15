import type { RequestHandler } from "express";
import "../types/express";
import { verifyAccessToken } from "../auth/tokens";
import { HttpError } from "../errors";

const BEARER_PATTERN = /^Bearer ([A-Za-z0-9._-]+)$/;

/** Exige un en-tête "Authorization: Bearer <jwt>" valide et en déduit request.user. */
export function authenticate(jwtSecret: string): RequestHandler {
  return (request, _response, next) => {
    const match = BEARER_PATTERN.exec(request.headers.authorization ?? "");
    const userId = match ? verifyAccessToken(match[1], jwtSecret) : null;

    if (!userId) {
      next(new HttpError(401, "UNAUTHENTICATED", "Authentification requise."));
      return;
    }

    request.user = { id: userId };
    next();
  };
}
