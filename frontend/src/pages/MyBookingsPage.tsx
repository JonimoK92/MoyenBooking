import { useCallback, useEffect, useState } from "react";
import { cancelBooking, listMyBookings, type Booking } from "../api/bookings";
import { ApiError } from "../api/client";
import { formatInstant, formatTimeRange } from "../lib/dates";

const STATUS_LABELS: Record<Booking["status"], string> = {
  upcoming: "À venir",
  ongoing: "En cours",
  past: "Passée",
  cancelled: "Annulée",
};

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const result = await listMyBookings();
      setBookings(result);
      setError(null);
    } catch (err) {
      setBookings([]);
      setError(err instanceof ApiError ? err.message : "Impossible de charger vos réservations.");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function handleCancel(booking: Booking) {
    setPendingCancelId(booking.id);
    setError(null);
    setInfo(null);

    try {
      await cancelBooking(booking.id);
      setInfo(`Réservation de « ${booking.roomName} » annulée : le créneau redevient disponible.`);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Annulation impossible pour le moment.");
    } finally {
      setPendingCancelId(null);
    }
  }

  return (
    <>
      <section className="hero">
        <h1>Mes réservations</h1>
        <p>Vos réservations passées, en cours et à venir.</p>
      </section>

      <section className="content-section" aria-label="Historique des réservations">
        {info && (
          <p className="success-banner" role="status">
            {info}
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {bookings === null ? (
          <p className="hint">Chargement…</p>
        ) : bookings.length === 0 ? (
          <p className="hint">Vous n'avez aucune réservation pour le moment.</p>
        ) : (
          <ul className="booking-list">
            {bookings.map((booking) => (
              <li key={booking.id} className={`booking-item status-${booking.status}`}>
                <div className="booking-details">
                  <strong>{booking.roomName}</strong>
                  <span>{formatInstant(booking.startAt)}</span>
                  <span>
                    Créneau {formatTimeRange(booking.startAt, booking.endAt)} (fin exclue)
                  </span>
                </div>
                <div className="booking-actions">
                  <span className={`status-badge badge-${booking.status}`}>
                    {STATUS_LABELS[booking.status]}
                  </span>
                  {booking.status === "upcoming" &&
                    (pendingCancelId === booking.id ? (
                      <span className="hint">Annulation…</span>
                    ) : (
                      <button
                        type="button"
                        className="danger-button"
                        onClick={() => void handleCancel(booking)}
                      >
                        Annuler
                      </button>
                    ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
