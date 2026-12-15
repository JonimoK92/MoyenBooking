export interface SessionUser {
  id: string;
  username: string;
  email: string;
}

export interface Session {
  token: string;
  user: SessionUser;
}

const TOKEN_KEY = "moyenbooking.token";
const USER_KEY = "moyenbooking.user";

/** Conserve la session côté client : le jeton JWT est réutilisé pour chaque requête authentifiée. */
export function saveSession(session: Session): void {
  localStorage.setItem(TOKEN_KEY, session.token);
  localStorage.setItem(USER_KEY, JSON.stringify(session.user));
}

export function getSession(): Session | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);
  if (!token || !rawUser) {
    return null;
  }

  try {
    return { token, user: JSON.parse(rawUser) as SessionUser };
  } catch {
    clearSession();
    return null;
  }
}

/** Déconnexion : suppression du jeton ; il reste techniquement valide côté serveur jusqu'à expiration (1 h). */
export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}
