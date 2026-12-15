import type { Queryable } from "./bookingRepository";

export interface Room {
  id: string;
  name: string;
  capacity: number;
  amenities: string[];
}

export interface RoomFilters {
  minCapacity?: number;
  amenity?: string;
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

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const result = await db.query<{ id: string; name: string; capacity: number; amenities: string[] }>(
        `SELECT id, name, capacity, amenities FROM rooms ${whereClause} ORDER BY name`,
        params,
      );

      return result.rows;
    },
  };
}
