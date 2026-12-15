import { z } from "zod";
import { endAfterStart, timeSlotFields } from "./bookings";

// Les paramètres de requête arrivent en chaînes : on convertit puis on vérifie la borne.
const positiveInt = z
  .string()
  .regex(/^\d+$/, "Capacité minimale invalide : entier positif attendu.")
  .transform(Number)
  .refine((value) => value > 0, { error: "La capacité minimale doit être supérieure à 0." });

/** Paramètres de GET /api/rooms : filtres facultatifs, et créneau dont on veut la disponibilité. */
export const roomQuerySchema = z
  .strictObject({
    minCapacity: positiveInt.optional(),
    amenity: z
      .string()
      .trim()
      .min(1, "Équipement recherché attendu.")
      .max(50, "Nom d'équipement trop long.")
      .optional(),
    startAt: timeSlotFields.startAt.optional(),
    endAt: timeSlotFields.endAt.optional(),
  })
  .refine((query) => (query.startAt === undefined) === (query.endAt === undefined), {
    error: "Le début et la fin du créneau doivent être fournis ensemble.",
    path: ["endAt"],
  })
  .refine(endAfterStart.check, endAfterStart.params);

export type RoomQuery = z.infer<typeof roomQuerySchema>;
