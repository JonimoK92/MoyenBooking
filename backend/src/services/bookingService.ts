import { HttpError } from "../errors";
import type { Booking, BookingRepository, TimeSlot } from "../repositories/bookingRepository";

export type BookingStatus = "upcoming" | "ongoing" | "past" | "cancelled";

export interface BookingView extends Booking {
  status: BookingStatus;
}

export interface BookingService {
  checkAvailability(roomId: string, slot: TimeSlot): Promise<boolean>;
  bookRoom(userId: string, roomId: string, slot: TimeSlot): Promise<BookingView>;
  listUserBookings(userId: string): Promise<BookingView[]>;
  cancelBooking(userId: string, bookingId: string): Promise<BookingView>;
}

/** Statut d'une réservation à un instant donné ; les créneaux sont semi-ouverts [startAt, endAt). */
export function getBookingStatus(booking: Booking, now: Date): BookingStatus {
  if (booking.cancelledAt) {
    return "cancelled";
  }
  if (booking.endAt.getTime() <= now.getTime()) {
    return "past";
  }
  if (booking.startAt.getTime() <= now.getTime()) {
    return "ongoing";
  }
  return "upcoming";
}

const roomNotFound = () => new HttpError(404, "ROOM_NOT_FOUND", "Salle introuvable.");

export function createBookingService(
  repository: BookingRepository,
  now: () => Date = () => new Date(),
): BookingService {
  function withStatus(booking: Booking, at: Date): BookingView {
    return { ...booking, status: getBookingStatus(booking, at) };
  }

  function assertSlotInFuture(slot: TimeSlot, at: Date): void {
    if (slot.startAt.getTime() <= at.getTime()) {
      throw new HttpError(400, "SLOT_IN_PAST", "Le créneau doit commencer dans le futur.");
    }
  }

  return {
    async checkAvailability(roomId, slot) {
      assertSlotInFuture(slot, now());
      const result = await repository.checkAvailability(roomId, slot);
      if (!result.roomExists) {
        throw roomNotFound();
      }
      return result.available;
    },

    async bookRoom(userId, roomId, slot) {
      const at = now();
      assertSlotInFuture(slot, at);
      const result = await repository.create(userId, roomId, slot);

      switch (result.status) {
        case "created":
          return withStatus(result.booking, at);
        case "room_not_found":
          throw roomNotFound();
        case "slot_taken":
          throw new HttpError(
            409,
            "SLOT_UNAVAILABLE",
            "Cette salle est déjà réservée sur tout ou partie de ce créneau.",
          );
        case "deadlock":
          // Second interblocage consécutif après le nouvel essai du dépôt : situation
          // transitoire de contention, la requête doit être rejouée par le client.
          throw new HttpError(
            503,
            "BOOKING_RETRY_NEEDED",
            "La réservation n'a pas pu être traitée en raison d'une contention, veuillez réessayer.",
          );
      }
    },

    async listUserBookings(userId) {
      const at = now();
      const bookings = await repository.listByUser(userId);
      return bookings.map((booking) => withStatus(booking, at));
    },

    async cancelBooking(userId, bookingId) {
      const at = now();
      const result = await repository.cancel(userId, bookingId, at);

      switch (result.status) {
        case "cancelled":
          return withStatus(result.booking, at);
        case "not_found":
          throw new HttpError(404, "BOOKING_NOT_FOUND", "Réservation introuvable.");
        case "already_cancelled":
          throw new HttpError(409, "BOOKING_ALREADY_CANCELLED", "Cette réservation est déjà annulée.");
        case "already_started":
          throw new HttpError(
            409,
            "BOOKING_ALREADY_STARTED",
            "Une réservation commencée ou passée ne peut plus être annulée.",
          );
      }
    },
  };
}
