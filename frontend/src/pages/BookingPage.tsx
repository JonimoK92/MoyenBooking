import { useState, type FormEvent } from "react";
import { bookRoom, checkAvailability } from "../api/bookings";
import { ApiError } from "../api/client";
import { SlotFields } from "../components/SlotFields";
import { formatInstant, formatTimeRange } from "../lib/dates";
import { toInstants, type SlotSelection } from "../lib/slots";
import type { Room } from "../api/rooms";

interface BookingPageProps {
  room: Room;
  initialSlot: SlotSelection;
  onBack: () => void;
  onBooked: () => void;
}

export function BookingPage({ room, initialSlot, onBack, onBooked }: BookingPageProps) {
  const [slot, setSlot] = useState(initialSlot);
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

    const { startAt, endAt } = toInstants(slot);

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
          <SlotFields slot={slot} onChange={setSlot} />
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
