import type { Pool } from "pg";

export type Queryable = Pick<Pool, "query">;

export interface TimeSlot {
  startAt: Date;
  endAt: Date;
}

export interface Booking {
  id: string;
  userId: string;
  roomId: string;
  roomName: string;
  startAt: Date;
  endAt: Date;
  createdAt: Date;
  cancelledAt: Date | null;
}

export interface AvailabilityResult {
  roomExists: boolean;
  available: boolean;
}

export type CreateBookingResult =
  | { status: "created"; booking: Booking }
  | { status: "room_not_found" }
  | { status: "slot_taken" };

export type CancelBookingResult =
  | { status: "cancelled"; booking: Booking }
  | { status: "not_found" }
  | { status: "already_cancelled" }
  | { status: "already_started" };

export interface BookingRepository {
  checkAvailability(roomId: string, slot: TimeSlot): Promise<AvailabilityResult>;
  create(userId: string, roomId: string, slot: TimeSlot): Promise<CreateBookingResult>;
  listByUser(userId: string): Promise<Booking[]>;
  cancel(userId: string, bookingId: string, now: Date): Promise<CancelBookingResult>;
}

interface BookingRow {
  id: string;
  user_id: string;
  room_id: string;
  room_name: string;
  start_at: Date;
  end_at: Date;
  created_at: Date;
  cancelled_at: Date | null;
}

const BOOKING_COLUMNS = "id, user_id, room_id, start_at, end_at, created_at, cancelled_at";

function toBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    userId: row.user_id,
    roomId: row.room_id,
    roomName: row.room_name,
    startAt: row.start_at,
    endAt: row.end_at,
    createdAt: row.created_at,
    cancelledAt: row.cancelled_at,
  };
}

/**
 * Sous-requête SQL : réservations actives d'une salle qui chevauchent un créneau semi-ouvert.
 * Les arguments sont des noms de colonnes ou des paramètres ($1), jamais des valeurs du client.
 */
export function overlappingBookings(roomId: string, startAt: string, endAt: string): string {
  return `SELECT 1 FROM bookings
          WHERE room_id = ${roomId}
            AND cancelled_at IS NULL
            AND tstzrange(start_at, end_at, '[)') && tstzrange(${startAt}, ${endAt}, '[)')`;
}

export function createBookingRepository(db: Queryable): BookingRepository {
  return {
    async checkAvailability(roomId, slot) {
      const result = await db.query<{ room_exists: boolean; available: boolean }>(
        `SELECT
           EXISTS (SELECT 1 FROM rooms WHERE id = $1) AS room_exists,
           NOT EXISTS (${overlappingBookings("$1", "$2", "$3")}) AS available`,
        [roomId, slot.startAt, slot.endAt],
      );
      const row = result.rows[0];
      return { roomExists: row.room_exists, available: row.room_exists && row.available };
    },

    async create(userId, roomId, slot) {
      // La contrainte bookings_no_overlap refuse les chevauchements, même en cas de concurrence.
      // Verrouiller la salle fait passer ses réservations une par une et évite les deadlocks.
      // ON CONFLICT DO NOTHING signale le conflit sans lever d'erreur : avec une erreur,
      // pool.query ferme la connexion et chaque refus obligerait à en rouvrir une.
      const result = await db.query<BookingRow | { id: null }>(
        `WITH room AS (
           SELECT id, name FROM rooms WHERE id = $2 FOR NO KEY UPDATE
         ), inserted AS (
           INSERT INTO bookings (user_id, room_id, start_at, end_at)
           SELECT $1, room.id, $3, $4 FROM room
           ON CONFLICT ON CONSTRAINT bookings_no_overlap DO NOTHING
           RETURNING ${BOOKING_COLUMNS}
         )
         SELECT inserted.*, room.name AS room_name FROM room LEFT JOIN inserted ON true`,
        [userId, roomId, slot.startAt, slot.endAt],
      );

      // Aucune ligne : salle inexistante. Ligne sans identifiant : créneau déjà pris.
      const row = result.rows[0];
      if (!row) {
        return { status: "room_not_found" };
      }
      return row.id === null
        ? { status: "slot_taken" }
        : { status: "created", booking: toBooking(row) };
    },

    async listByUser(userId) {
      const result = await db.query<BookingRow>(
        `SELECT bookings.*, rooms.name AS room_name
         FROM bookings JOIN rooms ON rooms.id = bookings.room_id
         WHERE bookings.user_id = $1
         ORDER BY bookings.start_at DESC, bookings.created_at DESC`,
        [userId],
      );
      return result.rows.map(toBooking);
    },

    async cancel(userId, bookingId, now) {
      // Un seul UPDATE conditionnel : propriétaire, "pas encore annulée" et "pas encore commencée"
      // sont vérifiés de façon atomique, donc deux annulations simultanées ne peuvent pas réussir toutes les deux.
      const updated = await db.query<BookingRow>(
        `WITH cancelled AS (
           UPDATE bookings SET cancelled_at = $3
           WHERE id = $1 AND user_id = $2 AND cancelled_at IS NULL AND start_at > $3
           RETURNING ${BOOKING_COLUMNS}
         )
         SELECT cancelled.*, rooms.name AS room_name
         FROM cancelled JOIN rooms ON rooms.id = cancelled.room_id`,
        [bookingId, userId, now],
      );

      if (updated.rows[0]) {
        return { status: "cancelled", booking: toBooking(updated.rows[0]) };
      }

      // Explique le refus. La réservation d'un autre utilisateur est signalée comme introuvable
      // pour ne pas révéler son existence.
      const existing = await db.query<{ cancelled: boolean }>(
        "SELECT cancelled_at IS NOT NULL AS cancelled FROM bookings WHERE id = $1 AND user_id = $2",
        [bookingId, userId],
      );
      const row = existing.rows[0];
      if (!row) {
        return { status: "not_found" };
      }
      return row.cancelled ? { status: "already_cancelled" } : { status: "already_started" };
    },
  };
}
