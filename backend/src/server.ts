import { getJwtSecret } from "./config/auth";
import { getFrontendOrigin } from "./config/cors";
import { createDatabasePool } from "./config/database";
import { createApp } from "./app";

const port = Number(process.env.PORT ?? 3000);

async function startServer(): Promise<void> {
  const jwtSecret = getJwtSecret();
  const frontendOrigin = getFrontendOrigin();
  const databasePool = createDatabasePool();

  try {
    await databasePool.query("SELECT 1");
  } catch (error) {
    await databasePool.end();
    throw error;
  }

  createApp({ db: databasePool, jwtSecret, frontendOrigin }).listen(port, () => {
    console.log(`MoyenBooking API listening on port ${port}`);
  });
}

void startServer().catch((error: unknown) => {
  console.error("Unable to start the API:", error);
  process.exitCode = 1;
});
