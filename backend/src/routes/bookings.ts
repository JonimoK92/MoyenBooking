import { Router, type Request } from "express";
import "../types/express";
import { HttpError } from "../errors";
import type { Booking } from "../repositories/bookingRepository";
import type { BookingService } from "../services/bookingService";
import { availabilityQuerySchema, createBookingSchema } from "../validation/bookings";

function requireUserId(request: Request): string {
  const userId = request.user?.id;
  if (!userId) {
    throw new HttpError(401, "UNAUTHENTICATED", "Authentification requise.");
  }
  return userId;
}

function toBookingResponse(booking: Booking) {
  return {
    id: booking.id,
    roomId: booking.roomId,
    roomName: booking.roomName,
    startAt: booking.startAt.toISOString(),
    endAt: booking.endAt.toISOString(),
    createdAt: booking.createdAt.toISOString(),
  };
}

/** Booking routes; must be mounted behind the authenticate middleware. */
export function createBookingRouter(service: BookingService): Router {
  const router = Router();

  router.get("/availability", async (request, response) => {
    requireUserId(request);
    const query = availabilityQuerySchema.parse(request.query);
    const available = await service.checkAvailability(query.roomId, query);

    response.status(200).json({
      roomId: query.roomId,
      startAt: query.startAt.toISOString(),
      endAt: query.endAt.toISOString(),
      available,
    });
  });

  router.post("/", async (request, response) => {
    const userId = requireUserId(request);
    const body = createBookingSchema.parse(request.body);
    const booking = await service.bookRoom(userId, body.roomId, body);

    response.status(201).json(toBookingResponse(booking));
  });

  return router;
}
