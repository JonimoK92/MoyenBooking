import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Pool } from "pg";
import { createDatabasePool, getTestDatabaseUrl } from "../../src/config/database";

const schemaPath = path.resolve(__dirname, "../../db/schema.sql");

/**
 * Connects to DATABASE_TEST_URL only, double-checks that the connected database is a
 * *_test database, then applies the schema. Never points at the development database.
 */
export async function connectTestDatabase(): Promise<Pool> {
  const pool = createDatabasePool(getTestDatabaseUrl());

  try {
    const { rows } = await pool.query<{ name: string }>("SELECT current_database() AS name");
    if (!rows[0].name.endsWith("_test")) {
      throw new Error(`Refusing to use database "${rows[0].name}": its name must end in _test.`);
    }

    await pool.query(await readFile(schemaPath, "utf8"));
    return pool;
  } catch (error) {
    await pool.end();
    throw error;
  }
}

export async function clearTestDatabase(pool: Pool): Promise<void> {
  await pool.query("TRUNCATE bookings, rooms, users CASCADE");
}

export async function insertUser(pool: Pool, username: string): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO users (username, email, password_hash)
     VALUES ($1, $2, 'not-a-real-hash') RETURNING id`,
    [username, `${username}@example.test`],
  );
  return rows[0].id;
}

export async function insertRoom(pool: Pool, name: string, capacity = 10): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    "INSERT INTO rooms (name, capacity) VALUES ($1, $2) RETURNING id",
    [name, capacity],
  );
  return rows[0].id;
}
