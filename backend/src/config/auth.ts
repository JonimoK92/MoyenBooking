import "dotenv/config";

export const MIN_JWT_SECRET_LENGTH = 32;

export function getJwtSecret(environment: NodeJS.ProcessEnv = process.env): string {
  const secret = environment.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error("JWT_SECRET must be set.");
  }

  if (secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long.`);
  }

  return secret;
}
