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
}

export interface AvailabilityResult {
  roomExists: boolean;
  available: boolean;
}

export type CreateBookingResult =
  | { status: "created"; booking: Booking }
  | { status: "room_not_found" }
  | { status: "slot_taken" };

export interface BookingRepository {
  checkAvailability(roomId: string, slot: TimeSlot): Promise<AvailabilityResult>;
  create(userId: string, roomId: string, slot: TimeSlot): Promise<CreateBookingResult>;
}

// SQLSTATE raised by the bookings_no_overlap exclusion constraint.
const EXCLUSION_VIOLATION = "23P01";

interface BookingRow {
  id: string;
  user_id: string;
  room_id: string;
  room_name: string;
  start_at: Date;
  end_at: Date;
  created_at: Date;
}

function isExclusionViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === EXCLUSION_VIOLATION
  );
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
      try {
        // The INSERT ... SELECT inserts nothing when the room does not exist.
        // Overlaps are rejected by the database constraint, even under concurrency.
        const result = await db.query<BookingRow>(
          `WITH inserted AS (
             INSERT INTO bookings (user_id, room_id, start_at, end_at)
             SELECT $1, rooms.id, $3, $4 FROM rooms WHERE rooms.id = $2
             RETURNING id, user_id, room_id, start_at, end_at, created_at
           )
           SELECT inserted.*, rooms.name AS room_name
           FROM inserted JOIN rooms ON rooms.id = inserted.room_id`,
          [userId, roomId, slot.startAt, slot.endAt],
        );

        const row = result.rows[0];
        if (!row) {
          return { status: "room_not_found" };
        }

        return {
          status: "created",
          booking: {
            id: row.id,
            userId: row.user_id,
            roomId: row.room_id,
            roomName: row.room_name,
            startAt: row.start_at,
            endAt: row.end_at,
            createdAt: row.created_at,
          },
        };
      } catch (error) {
        if (isExclusionViolation(error)) {
          return { status: "slot_taken" };
        }
        throw error;
      }
    },
  };
}
