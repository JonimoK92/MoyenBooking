import { todayLocalDate } from "../lib/dates";
import { DURATIONS, START_TIMES, type SlotSelection } from "../lib/slots";

interface SlotFieldsProps {
  slot: SlotSelection;
  onChange: (slot: SlotSelection) => void;
}

/** Champs date, heure de début et durée, communs à la liste des salles et à la réservation. */
export function SlotFields({ slot, onChange }: SlotFieldsProps) {
  return (
    <>
      <div className="filter-field">
        <label htmlFor="slot-date">Date</label>
        <input
          id="slot-date"
          type="date"
          min={todayLocalDate()}
          value={slot.date}
          onChange={(event) => onChange({ ...slot, date: event.target.value })}
          required
        />
      </div>
      <div className="filter-field">
        <label htmlFor="slot-start">Heure de début</label>
        <select
          id="slot-start"
          value={slot.startTime}
          onChange={(event) => onChange({ ...slot, startTime: event.target.value })}
        >
          {START_TIMES.map((time) => (
            <option key={time} value={time}>
              {time}
            </option>
          ))}
        </select>
      </div>
      <div className="filter-field">
        <label htmlFor="slot-duration">Durée</label>
        <select
          id="slot-duration"
          value={slot.duration}
          onChange={(event) => onChange({ ...slot, duration: Number(event.target.value) })}
        >
          {DURATIONS.map((option) => (
            <option key={option.minutes} value={option.minutes}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
