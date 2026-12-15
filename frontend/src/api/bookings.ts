import { apiFetch } from "./client";

export interface Booking {
  id: string;
  roomId: string;
  roomName: string;
  startAt: string;
  endAt: string;
  createdAt: string;
  cancelledAt: string | null;
  status: "upcoming" | "ongoing" | "past" | "cancelled";
}

export interface AvailabilityResponse {
  roomId: string;
  startAt: string;
  endAt: string;
  available: boolean;
}

export function checkAvailability(
  roomId: string,
  startAt: string,
  endAt: string,
): Promise<AvailabilityResponse> {
  const query = new URLSearchParams({ roomId, startAt, endAt });
  return apiFetch<AvailabilityResponse>(`/api/bookings/availability?${query}`);
}

export function bookRoom(roomId: string, startAt: string, endAt: string): Promise<Booking> {
  return apiFetch<Booking>("/api/bookings", { method: "POST", body: { roomId, startAt, endAt } });
}

export function listMyBookings(): Promise<Booking[]> {
  return apiFetch<Booking[]>("/api/bookings/me");
}

export function cancelBooking(bookingId: string): Promise<Booking> {
  return apiFetch<Booking>(`/api/bookings/${bookingId}`, { method: "DELETE" });
}
