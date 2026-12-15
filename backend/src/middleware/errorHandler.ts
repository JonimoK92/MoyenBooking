import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError } from "../errors";

function getClientErrorStatus(error: unknown): number | null {
  // Les erreurs de body-parser (JSON invalide, corps trop volumineux) portent un statut 4xx.
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status: unknown }).status;
    if (typeof status === "number" && status >= 400 && status < 500) {
      return status;
    }
  }

  return null;
}

export const notFoundHandler: RequestHandler = (_request, _response, next) => {
  next(new HttpError(404, "NOT_FOUND", "Ressource introuvable."));
};

/** Rend toute erreur sous la forme { error: { code, message } } sans divulguer de détail interne. */
export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }

  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Données invalides.",
        details: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  const clientErrorStatus = getClientErrorStatus(error);
  if (clientErrorStatus !== null) {
    response
      .status(clientErrorStatus)
      .json({ error: { code: "INVALID_REQUEST", message: "Requête invalide." } });
    return;
  }

  console.error(error);
  response
    .status(500)
    .json({ error: { code: "INTERNAL_ERROR", message: "Erreur interne du serveur." } });
};
