import "dotenv/config";

// Adresse par défaut du serveur de développement Vite.
const DEFAULT_FRONTEND_URL = "http://localhost:5173";

/** Origine (protocole, hôte et port) de l'interface autorisée à appeler l'API depuis un navigateur. */
export function getFrontendOrigin(environment: NodeJS.ProcessEnv = process.env): string {
  const frontendUrl = environment.FRONTEND_URL?.trim() || DEFAULT_FRONTEND_URL;

  if (!URL.canParse(frontendUrl) || !/^https?:$/.test(new URL(frontendUrl).protocol)) {
    throw new Error("FRONTEND_URL must be a valid HTTP or HTTPS URL.");
  }

  return new URL(frontendUrl).origin;
}
