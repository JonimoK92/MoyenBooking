import { apiFetch } from "./client";

export interface Room {
  id: string;
  name: string;
  capacity: number;
  amenities: string[];
  /** Présent si un créneau a été demandé. */
  available?: boolean;
}

export interface RoomFilters {
  minCapacity?: number;
  amenity?: string;
  startAt?: string;
  endAt?: string;
}

export function listRooms(filters: RoomFilters = {}): Promise<Room[]> {
  const params = new URLSearchParams();
  if (filters.minCapacity !== undefined) {
    params.set("minCapacity", String(filters.minCapacity));
  }
  if (filters.amenity) {
    params.set("amenity", filters.amenity);
  }
  if (filters.startAt && filters.endAt) {
    params.set("startAt", filters.startAt);
    params.set("endAt", filters.endAt);
  }
  const query = params.toString();

  return apiFetch<Room[]>(`/api/rooms${query ? `?${query}` : ""}`);
}
