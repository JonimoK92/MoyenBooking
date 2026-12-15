import { readFile } from "node:fs/promises";
import path from "node:path";
import { createDatabasePool, getDatabaseUrl, getTestDatabaseUrl } from "../config/database";

// Fonctionne depuis src/scripts (tsx) comme depuis dist/scripts (compilé).
const schemaPath = path.resolve(__dirname, "../../db/schema.sql");

async function applySchema(): Promise<void> {
  const useTestDatabase = process.argv.includes("--test");
  // getTestDatabaseUrl refuse une URL de test qui n'est pas distincte ou ne finit pas par _test.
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
