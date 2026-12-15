import { useEffect, useState } from "react";
import { listRooms, type Room } from "../api/rooms";
import { ApiError } from "../api/client";
import { SlotFields } from "../components/SlotFields";
import { formatDay, formatTimeRange } from "../lib/dates";
import { getNextSlot, toInstants, type SlotSelection } from "../lib/slots";

interface Search {
  slot: SlotSelection;
  minCapacity?: number;
  amenity?: string;
}

interface RoomsPageProps {
  onBookRoom: (room: Room, slot: SlotSelection) => void;
}

export function RoomsPage({ onBookRoom }: RoomsPageProps) {
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [minCapacityInput, setMinCapacityInput] = useState("");
  const [amenityInput, setAmenityInput] = useState("");
  const [slotInput, setSlotInput] = useState(getNextSlot);
  // Dernière recherche lancée : c'est son créneau qui correspond aux disponibilités affichées.
  const [search, setSearch] = useState<Search>({ slot: slotInput });
  const searchedSlot = toInstants(search.slot);

  useEffect(() => {
    let cancelled = false;

    const { slot, ...filters } = search;

    listRooms({ ...filters, ...toInstants(slot) })
      .then((result) => {
        if (!cancelled) {
          setRooms(result);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRooms([]);
          setError(err instanceof ApiError ? err.message : "Impossible de charger les salles.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [search]);

  function handleSearch(event: React.FormEvent) {
    event.preventDefault();
    const capacity = Number.parseInt(minCapacityInput, 10);
    setRooms(null);
    setError(null);
    setSearch({
      slot: slotInput,
      minCapacity: Number.isFinite(capacity) && capacity > 0 ? capacity : undefined,
      amenity: amenityInput.trim() || undefined,
    });
  }

  return (
    <>
      <section className="hero">
        <h1>Trouvez votre prochaine salle</h1>
        <p>Choisissez une salle, un créneau, et réservez en deux clics.</p>
      </section>

      <section className="overlap-card" aria-label="Filtres de recherche">
        <form className="filter-form" onSubmit={handleSearch}>
          <SlotFields slot={slotInput} onChange={setSlotInput} />
          <div className="filter-field">
            <label htmlFor="filter-capacity">Capacité minimum</label>
            <input
              id="filter-capacity"
              type="number"
              min="1"
              placeholder="Ex. 8"
              value={minCapacityInput}
              onChange={(event) => setMinCapacityInput(event.target.value)}
            />
          </div>
          <div className="filter-field">
            <label htmlFor="filter-amenity">Équipement</label>
            <input
              id="filter-amenity"
              type="text"
              placeholder="Ex. vidéoprojecteur"
              value={amenityInput}
              onChange={(event) => setAmenityInput(event.target.value)}
            />
          </div>
          <button type="submit" className="primary-button">
            Rechercher
          </button>
        </form>
      </section>

      <section aria-label="Liste des salles">
        <h2 className="section-title">Salles</h2>
        <p className="slot-summary">
          Disponibilité le {formatDay(searchedSlot.startAt)},{" "}
          {formatTimeRange(searchedSlot.startAt, searchedSlot.endAt)}
        </p>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {rooms === null ? (
          <p className="hint">Chargement des salles…</p>
        ) : rooms.length === 0 ? (
          !error && <p className="hint">Aucune salle ne correspond à ces critères.</p>
        ) : (
          <div className="room-grid">
            {rooms.map((room) => (
              <article key={room.id} className="room-card">
                <div className="room-card-header">
                  <h3>{room.name}</h3>
                  <span
                    className={`status-badge ${room.available ? "badge-available" : "badge-occupied"}`}
                  >
                    {room.available ? "Disponible" : "Occupée"}
                  </span>
                </div>
                <p className="room-capacity">{room.capacity} personnes</p>
                {room.amenities.length > 0 ? (
                  <ul className="amenity-list">
                    {room.amenities.map((amenity) => (
                      <li key={amenity} className="amenity-chip">
                        {amenity}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="hint">Aucun équipement renseigné</p>
                )}
                <button
                  type="button"
                  className={room.available ? "primary-button" : "secondary-button"}
                  onClick={() => onBookRoom(room, search.slot)}
                >
                  {room.available ? "Réserver" : "Choisir un autre créneau"}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
