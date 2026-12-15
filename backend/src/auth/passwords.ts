import bcrypt from "bcrypt";

// Module natif bcrypt : le calcul se fait hors du fil principal, les autres requêtes ne l'attendent pas.
// Coût bcrypt : 10 est la valeur d'équilibre recommandée entre sécurité et latence.
const BCRYPT_COST = 10;

/** Hache un mot de passe avec bcrypt (le sel est généré par bcrypt et inclus dans le hash). */
export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/** Vérifie un mot de passe contre son hash bcrypt, en temps constant. Un hash corrompu ou inconnu compte comme un échec. */
export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, passwordHash);
  } catch {
    return false;
  }
}
