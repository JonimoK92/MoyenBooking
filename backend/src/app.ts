import express from "express";
import { authenticate } from "./middleware/authenticate";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { createBookingRepository, type Queryable } from "./repositories/bookingRepository";
import { createBookingRouter } from "./routes/bookings";
import { createBookingService } from "./services/bookingService";

export interface AppDependencies {
  db: Queryable;
  jwtSecret: string;
  /** Horloge utilisée par les règles métier ; injectable pour des tests déterministes. */
  now?: () => Date;
}

export function createApp({ db, jwtSecret, now }: AppDependencies) {
  const app = express();
  app.disable("x-powered-by");

  app.use(express.json({ limit: "10kb" }));
  app.get("/api/health", (_request, response) => {
    response.status(200).json({ status: "ok" });
  });

  const bookingService = createBookingService(createBookingRepository(db), now);
  app.use("/api/bookings", authenticate(jwtSecret), createBookingRouter(bookingService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
