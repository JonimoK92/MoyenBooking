import { apiFetch } from "./client";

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

export function listRooms(filters: RoomFilters = {}): Promise<Room[]> {
  const params = new URLSearchParams();
  if (filters.minCapacity !== undefined) {
    params.set("minCapacity", String(filters.minCapacity));
  }
  if (filters.amenity) {
    params.set("amenity", filters.amenity);
  }
  const query = params.toString();

  return apiFetch<Room[]>(`/api/rooms${query ? `?${query}` : ""}`);
}
