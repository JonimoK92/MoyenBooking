import { Router, type Request } from "express";
import "../types/express";
import { HttpError } from "../errors";
import type { BookingService, BookingView } from "../services/bookingService";
import {
  availabilityQuerySchema,
  bookingIdParamsSchema,
  createBookingSchema,
} from "../validation/bookings";

function requireUserId(request: Request): string {
  const userId = request.user?.id;
  if (!userId) {
    throw new HttpError(401, "UNAUTHENTICATED", "Authentification requise.");
  }
  return userId;
}

function toBookingResponse(booking: BookingView) {
  return {
    id: booking.id,
    roomId: booking.roomId,
    roomName: booking.roomName,
    startAt: booking.startAt.toISOString(),
    endAt: booking.endAt.toISOString(),
    createdAt: booking.createdAt.toISOString(),
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
    status: booking.status,
  };
}

/** Routes des réservations ; à monter derrière le middleware authenticate. */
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

  router.get("/me", async (request, response) => {
    const bookings = await service.listUserBookings(requireUserId(request));
    response.status(200).json(bookings.map(toBookingResponse));
  });

  router.post("/", async (request, response) => {
    const userId = requireUserId(request);
    const body = createBookingSchema.parse(request.body);
    const booking = await service.bookRoom(userId, body.roomId, body);

    response.status(201).json(toBookingResponse(booking));
  });

  router.delete("/:bookingId", async (request, response) => {
    const userId = requireUserId(request);
    const { bookingId } = bookingIdParamsSchema.parse(request.params);
    const booking = await service.cancelBooking(userId, bookingId);

    response.status(200).json(toBookingResponse(booking));
  });

  return router;
}
