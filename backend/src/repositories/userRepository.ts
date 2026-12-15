import type { Queryable } from "./bookingRepository";

export interface User {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
}

export type CreateUserResult =
  | { status: "created"; user: User }
  | { status: "email_taken" }
  | { status: "username_taken" };

export interface UserRepository {
  create(input: { username: string; email: string; passwordHash: string }): Promise<CreateUserResult>;
  findByEmail(email: string): Promise<User | null>;
}

interface UserRow {
  id: string;
  username: string;
  email: string;
  password_hash: string;
}

function toUser(row: UserRow): User {
  return { id: row.id, username: row.username, email: row.email, passwordHash: row.password_hash };
}

// SQLSTATE levé par une violation d'unicité (users_username_key ou users_email_lower_unique).
const UNIQUE_VIOLATION = "23505";

function isUniqueViolation(error: unknown): error is { code: string; constraint: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === UNIQUE_VIOLATION &&
    typeof (error as { constraint?: unknown }).constraint === "string"
  );
}

export function createUserRepository(db: Queryable): UserRepository {
  return {
    async create({ username, email, passwordHash }) {
      try {
        const result = await db.query<UserRow>(
          `INSERT INTO users (username, email, password_hash)
           VALUES ($1, $2, $3)
           RETURNING id, username, email, password_hash`,
          [username, email, passwordHash],
        );
        return { status: "created", user: toUser(result.rows[0]) };
      } catch (error) {
        if (isUniqueViolation(error)) {
          // L'unicité de l'e-mail ignore la casse via users_email_lower_unique.
          return error.constraint === "users_email_lower_unique"
            ? { status: "email_taken" }
            : { status: "username_taken" };
        }
        throw error;
      }
    },

    async findByEmail(email) {
      const result = await db.query<UserRow>(
        "SELECT id, username, email, password_hash FROM users WHERE lower(email) = lower($1)",
        [email],
      );
      const row = result.rows[0];
      return row ? toUser(row) : null;
    },
  };
}
