import { useState, type FormEvent } from "react";
import { bookRoom, checkAvailability } from "../api/bookings";
import { ApiError } from "../api/client";
import { addMinutes, formatInstant, formatTimeRange, toIsoInstant, todayLocalDate } from "../lib/dates";
import type { Room } from "../api/rooms";

interface BookingPageProps {
  room: Room;
  onBack: () => void;
  onBooked: () => void;
}

// Créneaux proposés : de 08:00 à 19:30 toutes les 30 minutes.
const START_TIMES: string[] = Array.from({ length: 24 }, (_, index) => {
  const hour = 8 + Math.floor(index / 2);
  const minute = index % 2 === 0 ? "00" : "30";
  return `${String(hour).padStart(2, "0")}:${minute}`;
});

const DURATIONS = [
  { minutes: 30, label: "30 minutes" },
  { minutes: 60, label: "1 heure" },
  { minutes: 90, label: "1 heure 30" },
  { minutes: 120, label: "2 heures" },
  { minutes: 180, label: "3 heures" },
];

export function BookingPage({ room, onBack, onBooked }: BookingPageProps) {
  const [date, setDate] = useState(todayLocalDate());
  const [startTime, setStartTime] = useState("09:00");
  const [duration, setDuration] = useState(60);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Étape de confirmation : le créneau est d'abord vérifié, puis validé explicitement.
  const [proposedSlot, setProposedSlot] = useState<{ startAt: string; endAt: string } | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  async function handleCheck(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setConfirmation(null);
    setProposedSlot(null);
    setPending(true);

    const startAt = toIsoInstant(date, startTime);
    const endAt = addMinutes(startAt, duration);

    try {
      const availability = await checkAvailability(room.id, startAt, endAt);
      if (availability.available) {
        setProposedSlot({ startAt, endAt });
      } else {
        setError("Cette salle est déjà réservée sur tout ou partie de ce créneau.");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Vérification impossible pour le moment.");
    } finally {
      setPending(false);
    }
  }

  async function handleConfirm() {
    if (!proposedSlot) {
      return;
    }
    setPending(true);
    setError(null);

    try {
      await bookRoom(room.id, proposedSlot.startAt, proposedSlot.endAt);
      setProposedSlot(null);
      setConfirmation("Réservation confirmée ! Retrouvez-la dans « Mes réservations ».");
    } catch (err) {
      setProposedSlot(null);
      setError(
        err instanceof ApiError
          ? err.message
          : "La réservation n'a pas pu être enregistrée, réessayez.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <section className="hero">
        <h1>Réserver une salle</h1>
        <p>Vérifiez la disponibilité puis confirmez votre créneau.</p>
      </section>

      <section className="overlap-card" aria-label="Détails de la salle réservée">
        <div className="booking-room-summary">
          <strong>{room.name}</strong>
          <span>
            {room.capacity} personnes · {room.amenities.join(", ") || "sans équipement listé"}
          </span>
          <button type="button" className="link-button" onClick={onBack}>
            Retour aux salles
          </button>
        </div>

        <form className="filter-form" onSubmit={handleCheck}>
          <div className="filter-field">
            <label htmlFor="booking-date">Date</label>
            <input
              id="booking-date"
              type="date"
              min={todayLocalDate()}
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </div>
          <div className="filter-field">
            <label htmlFor="booking-start">Heure de début</label>
            <select
              id="booking-start"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
            >
              {START_TIMES.map((time) => (
                <option key={time} value={time}>
                  {time}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-field">
            <label htmlFor="booking-duration">Durée</label>
            <select
              id="booking-duration"
              value={duration}
              onChange={(event) => setDuration(Number(event.target.value))}
            >
              {DURATIONS.map((option) => (
                <option key={option.minutes} value={option.minutes}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="primary-button" disabled={pending}>
            {pending ? "Vérification…" : "Vérifier la disponibilité"}
          </button>
        </form>
      </section>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {proposedSlot && (
        <section className="confirm-card" aria-label="Confirmation de la réservation">
          <h3>Confirmez votre réservation</h3>
          <p>
            <strong>{room.name}</strong> — {formatInstant(proposedSlot.startAt)}
          </p>
          <p>
            Créneau {formatTimeRange(proposedSlot.startAt, proposedSlot.endAt)} (fin exclue)
          </p>
          <div className="confirm-actions">
            <button
              type="button"
              className="primary-button"
              onClick={handleConfirm}
              disabled={pending}
            >
              {pending ? "Enregistrement…" : "Confirmer la réservation"}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setProposedSlot(null)}
              disabled={pending}
            >
              Choisir un autre créneau
            </button>
          </div>
        </section>
      )}

      {confirmation && (
        <section className="success-card" role="status">
          <h3>{confirmation}</h3>
          <div className="confirm-actions">
            <button type="button" className="primary-button" onClick={onBooked}>
              Voir mes réservations
            </button>
            <button type="button" className="secondary-button" onClick={onBack}>
              Réserver une autre salle
            </button>
          </div>
        </section>
      )}
    </>
  );
}
