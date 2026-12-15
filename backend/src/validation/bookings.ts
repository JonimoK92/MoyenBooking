import { z } from "zod";

// ISO 8601 avec un fuseau explicite ("Z" ou "+01:00") pour que l'instant ne soit jamais ambigu.
const instant = z.iso
  .datetime({ offset: true, error: "Date ISO 8601 avec fuseau horaire attendue." })
  .transform((value) => new Date(value));

export const timeSlotFields = { startAt: instant, endAt: instant };

export const endAfterStart = {
  // Zod 4 exécute quand même les raffinements si un champ est invalide ; ces champs sont déjà signalés,
  // donc on ne compare que si les deux valeurs ont été converties en dates.
  check: (slot: { startAt?: unknown; endAt?: unknown }) =>
    !(slot.startAt instanceof Date && slot.endAt instanceof Date) ||
    slot.endAt.getTime() > slot.startAt.getTime(),
  params: { error: "La fin du créneau doit être après son début.", path: ["endAt"] },
};

const roomId = z.uuid({ error: "Identifiant de salle invalide." });

/** Corps de POST /api/bookings. Les clés inconnues (comme userId) sont refusées. */
export const createBookingSchema = z
  .strictObject({ roomId, ...timeSlotFields })
  .refine(endAfterStart.check, endAfterStart.params);

/** Paramètres de requête de GET /api/bookings/availability. */
export const availabilityQuerySchema = z
  .strictObject({ roomId, ...timeSlotFields })
  .refine(endAfterStart.check, endAfterStart.params);

/** Paramètres de chemin de DELETE /api/bookings/:bookingId. */
export const bookingIdParamsSchema = z.object({
  bookingId: z.uuid({ error: "Identifiant de réservation invalide." }),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
