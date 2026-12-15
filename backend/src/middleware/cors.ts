import type { RequestHandler } from "express";

/**
 * Autorise une seule origine à lire les réponses de l'API depuis un navigateur. Le jeton passe par
 * l'en-tête Authorization, sans cookie : Access-Control-Allow-Credentials est donc inutile.
 */
export function allowOrigin(origin: string): RequestHandler {
  return (request, response, next) => {
    response.set("Access-Control-Allow-Origin", origin);

    // Le navigateur envoie cette requête préliminaire sans jeton : y répondre avant l'authentification.
    if (request.method === "OPTIONS") {
      response.set("Access-Control-Allow-Methods", "GET, POST, DELETE");
      response.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
      response.sendStatus(204);
      return;
    }

    next();
  };
}
