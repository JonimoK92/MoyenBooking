import { hashPassword, verifyPassword } from "../auth/passwords";
import { signAccessToken } from "../auth/tokens";
import { HttpError } from "../errors";
import type { UserRepository } from "../repositories/userRepository";

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
}

export interface AuthResult {
  token: string;
  user: AuthenticatedUser;
}

export interface AuthService {
  register(input: { username: string; email: string; password: string }): Promise<AuthResult>;
  login(input: { email: string; password: string }): Promise<AuthResult>;
}

const emailAlreadyUsed = () =>
  new HttpError(409, "EMAIL_ALREADY_USED", "Un compte existe déjà avec cette adresse e-mail.");

const usernameAlreadyUsed = () =>
  new HttpError(409, "USERNAME_ALREADY_USED", "Ce nom d'utilisateur est déjà pris.");

// Message volontairement identique pour e-mail inconnu et mot de passe erroné,
// afin de ne pas révéler si une adresse est inscrite (énumération de comptes).
const invalidCredentials = () =>
  new HttpError(401, "INVALID_CREDENTIALS", "E-mail ou mot de passe incorrect.");

export function createAuthService(
  repository: UserRepository,
  jwtSecret: string,
): AuthService {
  function toAuthResult(user: AuthenticatedUser): AuthResult {
    return { token: signAccessToken(user.id, jwtSecret), user };
  }

  return {
    async register({ username, email, password }) {
      const passwordHash = await hashPassword(password);
      const result = await repository.create({ username, email, passwordHash });

      switch (result.status) {
        case "created":
          // Le hash n'est jamais renvoyé au client.
          return toAuthResult({ id: result.user.id, username: result.user.username, email: result.user.email });
        case "email_taken":
          throw emailAlreadyUsed();
        case "username_taken":
          throw usernameAlreadyUsed();
      }
    },

    async login({ email, password }) {
      const user = await repository.findByEmail(email);
      // La vérification bcrypt tourne même sans utilisateur connu : le temps de réponse ne
      // permet pas de distinguer « e-mail inconnu » de « mot de passe erroné ».
      const passwordMatches = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);

      if (!user || !passwordMatches) {
        throw invalidCredentials();
      }
      return toAuthResult({ id: user.id, username: user.username, email: user.email });
    },
  };
}

// Hash bcrypt factice d'un mot de passe quelconque : garantit un coût de comparaison
// réaliste même quand l'e-mail est inconnu (voir la remarque sur les temps de réponse).
const DUMMY_HASH = "$2a$10$C6UzMDM.H6dfI/f/IKcEeO7ZBlbXpVIWluF92SYFVlXzDwukLAZ2W";
