import { readFile } from "node:fs/promises";
import path from "node:path";
import { createDatabasePool, getDatabaseUrl, getTestDatabaseUrl } from "../config/database";

// Fonctionne depuis src/scripts (tsx) comme depuis dist/scripts (compilé).
const sqlDirectory = path.resolve(__dirname, "../../db");

async function applySqlFile(): Promise<void> {
  // --seed ajoute les salles de départ au lieu d'appliquer le schéma.
  const fileName = process.argv.includes("--seed") ? "seed.sql" : "schema.sql";
  const useTestDatabase = process.argv.includes("--test");
  // getTestDatabaseUrl refuse une URL de test qui n'est pas distincte ou ne finit pas par _test.
  const connectionString = useTestDatabase ? getTestDatabaseUrl() : getDatabaseUrl();
  const targetName = useTestDatabase ? "DATABASE_TEST_URL" : "DATABASE_URL";

  const sql = await readFile(path.join(sqlDirectory, fileName), "utf8");
  const pool = createDatabasePool(connectionString);

  try {
    await pool.query(sql);
    console.log(`${fileName} applied to the database from ${targetName}.`);
  } finally {
    await pool.end();
  }
}

void applySqlFile().catch((error: unknown) => {
  console.error("Unable to apply the SQL file:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
