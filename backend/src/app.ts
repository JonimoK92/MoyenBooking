import express from "express";
import { authenticate } from "./middleware/authenticate";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { createBookingRepository, type Queryable } from "./repositories/bookingRepository";
import { createRoomRepository } from "./repositories/roomRepository";
import { createUserRepository } from "./repositories/userRepository";
import { createAuthRouter } from "./routes/auth";
import { createBookingRouter } from "./routes/bookings";
import { createRoomRouter } from "./routes/rooms";
import { createAuthService } from "./services/authService";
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

  // Routes publiques : l'identité vient ensuite uniquement du jeton vérifié.
  const authService = createAuthService(createUserRepository(db), jwtSecret);
  app.use("/api/auth", createAuthRouter(authService));

  const bookingService = createBookingService(createBookingRepository(db), now);
  const roomRouter = createRoomRouter(createRoomRepository(db));
  app.use("/api/rooms", authenticate(jwtSecret), roomRouter);
  app.use("/api/bookings", authenticate(jwtSecret), createBookingRouter(bookingService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
