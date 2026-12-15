import { addMinutes, toIsoInstant, todayLocalDate } from "./dates";

/** Créneau tel qu'il est saisi : date et heure locales, durée en minutes. */
export interface SlotSelection {
  date: string;
  startTime: string;
  duration: number;
}

// Créneaux proposés : de 08:00 à 19:30 toutes les 30 minutes.
export const START_TIMES: string[] = Array.from({ length: 24 }, (_, index) => {
  const hour = 8 + Math.floor(index / 2);
  const minute = index % 2 === 0 ? "00" : "30";
  return `${String(hour).padStart(2, "0")}:${minute}`;
});

export const DURATIONS = [
  { minutes: 30, label: "30 minutes" },
  { minutes: 60, label: "1 heure" },
  { minutes: 90, label: "1 heure 30" },
  { minutes: 120, label: "2 heures" },
  { minutes: 180, label: "3 heures" },
];

/** Prochain créneau d'une heure : aujourd'hui s'il en reste un, sinon demain à la première heure. */
export function getNextSlot(): SlotSelection {
  const today = todayLocalDate();
  const now = Date.now();
  const startTime = START_TIMES.find((time) => new Date(toIsoInstant(today, time)).getTime() > now);

  return startTime
    ? { date: today, startTime, duration: 60 }
    : { date: todayLocalDate(1), startTime: START_TIMES[0], duration: 60 };
}

export function toInstants(slot: SlotSelection): { startAt: string; endAt: string } {
  const startAt = toIsoInstant(slot.date, slot.startTime);
  return { startAt, endAt: addMinutes(startAt, slot.duration) };
}
