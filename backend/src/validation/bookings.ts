import { z } from "zod";

// ISO 8601 with an explicit offset ("Z" or "+01:00") so the instant is never ambiguous.
const instant = z.iso
  .datetime({ offset: true, error: "Date ISO 8601 avec fuseau horaire attendue." })
  .transform((value) => new Date(value));

const timeSlotFields = { startAt: instant, endAt: instant };

const endAfterStart = {
  // Zod 4 still runs refinements when a field failed; those fields are already reported,
  // so only compare when both values were parsed into dates.
  check: (slot: { startAt: unknown; endAt: unknown }) =>
    !(slot.startAt instanceof Date && slot.endAt instanceof Date) ||
    slot.endAt.getTime() > slot.startAt.getTime(),
  params: { error: "La fin du créneau doit être après son début.", path: ["endAt"] },
};

const roomId = z.uuid({ error: "Identifiant de salle invalide." });

/** Body of POST /api/bookings. Unknown keys (such as userId) are rejected. */
export const createBookingSchema = z
  .strictObject({ roomId, ...timeSlotFields })
  .refine(endAfterStart.check, endAfterStart.params);

/** Query of GET /api/bookings/availability. */
export const availabilityQuerySchema = z
  .strictObject({ roomId, ...timeSlotFields })
  .refine(endAfterStart.check, endAfterStart.params);

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
