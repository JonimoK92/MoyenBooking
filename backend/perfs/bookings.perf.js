// TP08-TP11 : performances des réservations.
// Lancement : K6_BASE_URL=http://localhost:3000 ROOM_ID=<uuid> k6 run backend/perfs/bookings.perf.js
// ROOM_ID est l'identifiant d'une salle semée au préalable dans la base visée.
import { sleep } from "k6";
import { check } from "k6";
import exec from "k6/execution";
import { api, registerAndLogin } from "./helpers.js";

export const options = {
  vus: 3,
  duration: "30s",
  thresholds: {
    "http_req_duration{case:TP08_disponibilite}": ["p(95)<250"],
    "http_req_duration{case:TP09_creation_reservation}": ["p(95)<400"],
    "http_req_duration{case:TP10_mes_reservations}": ["p(95)<250"],
    "http_req_duration{case:TP11_annulation}": ["p(95)<300"],
    checks: ["rate>0.99"],
  },
};

// Crée l'utilisateur de test et calcule un point de départ de créneaux
// unique par exécution pour éviter tout conflit entre deux campagnes.
export function setup() {
  if (!__ENV.ROOM_ID) {
    throw new Error("ROOM_ID est requis : identifiant d'une salle de la base visée.");
  }
  const user = registerAndLogin("TP03_register");
  // Créneaux de 30 minutes, décalés par demi-heures entières depuis
  // 2030-01-02 ; l'horodatage du run garantit l'unicité entre campagnes.
  const halfHours = Math.floor(Date.now() / 1000) % 500000;
  const startBase = Date.parse("2030-01-02T00:00:00Z") + halfHours * 30 * 60 * 1000;
  return { token: user.token, startBase: startBase };
}

export default function (data) {
  const iteration = exec.scenario.iterationInTest;
  const start = new Date(data.startBase + iteration * 30 * 60 * 1000).toISOString();
  const end = new Date(data.startBase + (iteration + 1) * 30 * 60 * 1000).toISOString();

  // TP08 : consultation de la disponibilité d'un créneau de la salle.
  const availability = api(
    "GET",
    `/api/bookings/availability?roomId=${__ENV.ROOM_ID}&startAt=${start}&endAt=${end}`,
    {
      token: data.token,
      tag: "TP08_disponibilite",
    },
  );
  check(availability, { "TP08 disponibilité 200": (r) => r.status === 200 });

  // TP09 : création d'une réservation sur un créneau propre à l'itération.
  const created = api("POST", "/api/bookings", {
    token: data.token,
    body: { roomId: __ENV.ROOM_ID, startAt: start, endAt: end },
    tag: "TP09_creation_reservation",
  });
  check(created, { "TP09 réservation 201": (r) => r.status === 201 });
  const bookingId = created.status === 201 ? created.json("id") : null;

  // TP10 : consultation de ses propres réservations.
  const mine = api("GET", "/api/bookings/me", {
    token: data.token,
    tag: "TP10_mes_reservations",
  });
  check(mine, { "TP10 mes réservations 200": (r) => r.status === 200 });

  // TP11 : annulation de la réservation créée dans la même itération.
  if (bookingId) {
    const cancelled = api("DELETE", `/api/bookings/${bookingId}`, {
      token: data.token,
      tag: "TP11_annulation",
    });
    check(cancelled, { "TP11 annulation 200": (r) => r.status === 200 });
  }

  sleep(1);
}
