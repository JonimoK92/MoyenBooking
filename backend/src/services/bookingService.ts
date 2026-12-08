import { HttpError } from "../errors";
import type { Booking, BookingRepository, TimeSlot } from "../repositories/bookingRepository";

export interface BookingService {
  checkAvailability(roomId: string, slot: TimeSlot): Promise<boolean>;
  bookRoom(userId: string, roomId: string, slot: TimeSlot): Promise<Booking>;
}

const roomNotFound = () => new HttpError(404, "ROOM_NOT_FOUND", "Salle introuvable.");

export function createBookingService(
  repository: BookingRepository,
  now: () => Date = () => new Date(),
): BookingService {
  function assertSlotInFuture(slot: TimeSlot): void {
    if (slot.startAt.getTime() <= now().getTime()) {
      throw new HttpError(400, "SLOT_IN_PAST", "Le créneau doit commencer dans le futur.");
    }
  }

  return {
    async checkAvailability(roomId, slot) {
      assertSlotInFuture(slot);
      const result = await repository.checkAvailability(roomId, slot);
      if (!result.roomExists) {
        throw roomNotFound();
      }
      return result.available;
    },

    async bookRoom(userId, roomId, slot) {
      assertSlotInFuture(slot);
      const result = await repository.create(userId, roomId, slot);

      switch (result.status) {
        case "created":
          return result.booking;
        case "room_not_found":
          throw roomNotFound();
        case "slot_taken":
          throw new HttpError(
            409,
            "SLOT_UNAVAILABLE",
            "Cette salle est déjà réservée sur tout ou partie de ce créneau.",
          );
      }
    },
  };
}
