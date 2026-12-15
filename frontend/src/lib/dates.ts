/** Outils de manipulation des créneaux : les dates partent et reviennent en ISO 8601 avec fuseau. */

/** Construit un instant ISO 8601 à partir d'une date locale (aaaa-mm-jj) et d'une heure locale (hh:mm). */
export function toIsoInstant(date: string, time: string): string {
  return new Date(`${date}T${time}:00`).toISOString();
}

/** Décale un instant ISO de given minutes et renvoie le nouvel instant ISO. */
export function addMinutes(isoInstant: string, minutes: number): string {
  return new Date(new Date(isoInstant).getTime() + minutes * 60_000).toISOString();
}

/** Formate un instant ISO en français : « 2 janv. 2030, 10:00 ». */
export function formatInstant(isoInstant: string): string {
  return new Date(isoInstant).toLocaleString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Formate le jour d'un instant ISO en français : « mercredi 2 janvier 2030 ». */
export function formatDay(isoInstant: string): string {
  return new Date(isoInstant).toLocaleDateString("fr-FR", { dateStyle: "full" });
}

/** Intervalle semi-ouvert [début, fin) affiché « 10:00 – 11:00 ». */
export function formatTimeRange(startAt: string, endAt: string): string {
  const format = (iso: string) =>
    new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return `${format(startAt)} – ${format(endAt)}`;
}

/** Date du jour, décalée de daysAhead jours, au format aaaa-mm-jj et dans le fuseau local. */
export function todayLocalDate(daysAhead = 0): string {
  const now = new Date();
  now.setDate(now.getDate() + daysAhead);
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}
