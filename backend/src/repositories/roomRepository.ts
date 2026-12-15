import { overlappingBookings, type Queryable, type TimeSlot } from "./bookingRepository";

export interface Room {
  id: string;
  name: string;
  capacity: number;
  amenities: string[];
  /** Présent seulement si un créneau est demandé : la salle est-elle libre sur tout ce créneau ? */
  available?: boolean;
}

export interface RoomFilters {
  minCapacity?: number;
  amenity?: string;
  slot?: TimeSlot;
}

export interface RoomRepository {
  list(filters: RoomFilters): Promise<Room[]>;
}

export function createRoomRepository(db: Queryable): RoomRepository {
  return {
    async list(filters) {
      // Filtres facultatifs : la requête est construite avec des paramètres, jamais par concaténation.
      const conditions: string[] = [];
      const params: unknown[] = [];

      if (filters.minCapacity !== undefined) {
        params.push(filters.minCapacity);
        conditions.push(`capacity >= $${params.length}`);
      }
      if (filters.amenity !== undefined) {
        params.push(filters.amenity);
        conditions.push(`$${params.length} = ANY(amenities)`);
      }

      let columns = "id, name, capacity, amenities";
      if (filters.slot) {
        params.push(filters.slot.startAt, filters.slot.endAt);
        const [startAt, endAt] = [`$${params.length - 1}`, `$${params.length}`];
        columns += `, NOT EXISTS (${overlappingBookings("rooms.id", startAt, endAt)}) AS available`;
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const result = await db.query<Room>(
        `SELECT ${columns} FROM rooms ${whereClause} ORDER BY name`,
        params,
      );

      return result.rows;
    },
  };
}
