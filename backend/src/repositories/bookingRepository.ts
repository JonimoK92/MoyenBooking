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
  | { status: "slot_taken" }
  | { status: "deadlock" };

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

// SQLSTATE levé par la contrainte d'exclusion bookings_no_overlap.
const EXCLUSION_VIOLATION = "23P01";
// SQLSTATE levé quand PostgreSQL annule deux INSERT simultanés qui se
// verrouillent mutuellement dans l'index de la contrainte d'exclusion.
const DEADLOCK_DETECTED = "40P01";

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

function isExclusionViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === EXCLUSION_VIOLATION
  );
}

function isDeadlock(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === DEADLOCK_DETECTED
  );
}

async function insertOnce(
  db: Queryable,
  userId: string,
  roomId: string,
  slot: TimeSlot,
): Promise<CreateBookingResult> {
  try {
    // L'INSERT ... SELECT n'insère rien si la salle n'existe pas.
    // Le verrou FOR UPDATE sur la salle sérialise les réservations simultanées :
    // chaque transaction ne prend qu'un seul verrou avant d'insérer, donc deux
    // demandes ne peuvent pas s'interbloquer dans l'index de la contrainte
    // d'exclusion. Les chevauchements restent refusés par la base.
    const result = await db.query<BookingRow>(
      `WITH locked AS (
         SELECT id FROM rooms WHERE rooms.id = $2 FOR UPDATE
       ), inserted AS (
         INSERT INTO bookings (user_id, room_id, start_at, end_at)
         SELECT $1, locked.id, $3, $4 FROM locked
         RETURNING ${BOOKING_COLUMNS}
       )
       SELECT inserted.*, rooms.name AS room_name
       FROM inserted JOIN rooms ON rooms.id = inserted.room_id`,
      [userId, roomId, slot.startAt, slot.endAt],
    );

    const row = result.rows[0];
    return row ? { status: "created", booking: toBooking(row) } : { status: "room_not_found" };
  } catch (error) {
    if (isExclusionViolation(error)) {
      return { status: "slot_taken" };
    }
    if (isDeadlock(error)) {
      // La transaction annulée par l'interblocage n'a rien écrit : un nouvel
      // essai retrouve l'état réel et se traduit par created ou slot_taken.
      return { status: "deadlock" };
    }
    throw error;
  }
}

export function createBookingRepository(db: Queryable): BookingRepository {
  return {
    async checkAvailability(roomId, slot) {
      const result = await db.query<{ room_exists: boolean; available: boolean }>(
        `SELECT
           EXISTS (SELECT 1 FROM rooms WHERE id = $1) AS room_exists,
           NOT EXISTS (
             SELECT 1 FROM bookings
             WHERE room_id = $1
               AND cancelled_at IS NULL
               AND tstzrange(start_at, end_at, '[)') && tstzrange($2, $3, '[)')
           ) AS available`,
        [roomId, slot.startAt, slot.endAt],
      );
      const row = result.rows[0];
      return { roomExists: row.room_exists, available: row.room_exists && row.available };
    },

    async create(userId, roomId, slot) {
      const firstAttempt = await insertOnce(db, userId, roomId, slot);
      if (firstAttempt.status !== "deadlock") {
        return firstAttempt;
      }
      return insertOnce(db, userId, roomId, slot);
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
