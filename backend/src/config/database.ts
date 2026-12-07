import "dotenv/config";
import { Pool } from "pg";

function getDatabaseName(connectionString: string, variableName: string): string {
  let url: URL;

  try {
    url = new URL(connectionString);
  } catch {
    throw new Error(`${variableName} must be a valid PostgreSQL connection URL.`);
  }

  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error(`${variableName} must use the postgres or postgresql protocol.`);
  }

  const databaseName = url.pathname.slice(1);
  if (!databaseName || databaseName.includes("/")) {
    throw new Error(`${variableName} must include exactly one database name.`);
  }

  return databaseName;
}

export function getDatabaseUrl(environment: NodeJS.ProcessEnv = process.env): string {
  const databaseUrl = environment.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL must be set.");
  }

  getDatabaseName(databaseUrl, "DATABASE_URL");
  return databaseUrl;
}

export function getTestDatabaseUrl(environment: NodeJS.ProcessEnv = process.env): string {
  const databaseUrl = getDatabaseUrl(environment);
  const testDatabaseUrl = environment.DATABASE_TEST_URL?.trim();
  if (!testDatabaseUrl) {
    throw new Error("DATABASE_TEST_URL must be set before running database tests.");
  }

  const developmentDatabaseName = getDatabaseName(databaseUrl, "DATABASE_URL");
  const testDatabaseName = getDatabaseName(testDatabaseUrl, "DATABASE_TEST_URL");

  if (developmentDatabaseName.toLowerCase() === testDatabaseName.toLowerCase()) {
    throw new Error("DATABASE_TEST_URL must point to a different database than DATABASE_URL.");
  }

  if (!testDatabaseName.endsWith("_test")) {
    throw new Error('The database name in DATABASE_TEST_URL must end in "_test".');
  }

  return testDatabaseUrl;
}

export function createDatabasePool(connectionString = getDatabaseUrl()): Pool {
  return new Pool({ connectionString });
}
