import { readFile } from "node:fs/promises";
import path from "node:path";
import { createDatabasePool, getDatabaseUrl, getTestDatabaseUrl } from "../config/database";

// Works from both src/scripts (tsx) and dist/scripts (compiled).
const schemaPath = path.resolve(__dirname, "../../db/schema.sql");

async function applySchema(): Promise<void> {
  const useTestDatabase = process.argv.includes("--test");
  // getTestDatabaseUrl refuses a test URL that is not distinct and does not end in _test.
  const connectionString = useTestDatabase ? getTestDatabaseUrl() : getDatabaseUrl();
  const targetName = useTestDatabase ? "DATABASE_TEST_URL" : "DATABASE_URL";

  const schema = await readFile(schemaPath, "utf8");
  const pool = createDatabasePool(connectionString);

  try {
    await pool.query(schema);
    console.log(`Schema applied to the database from ${targetName}.`);
  } finally {
    await pool.end();
  }
}

void applySchema().catch((error: unknown) => {
  console.error("Unable to apply the schema:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
