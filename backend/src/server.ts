import { createDatabasePool } from "./config/database";
import { createApp } from "./app";

const port = Number(process.env.PORT ?? 3000);

async function startServer(): Promise<void> {
  const databasePool = createDatabasePool();

  try {
    await databasePool.query("SELECT 1");
  } catch (error) {
    await databasePool.end();
    throw error;
  }

  createApp().listen(port, () => {
    console.log(`MoyenBooking API listening on port ${port}`);
  });
}

void startServer().catch((error: unknown) => {
  console.error("Unable to connect to PostgreSQL:", error);
  process.exitCode = 1;
});
