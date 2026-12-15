// Scénarios de performance k6. À lancer avec "npm run test:perf" (voir run.ts) :
// le lanceur prépare la base de test, démarre l'API et fournit les variables __ENV.
import http from "k6/http";
import { check } from "k6";
import exec from "k6/execution";
import { Counter } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL;
const data = JSON.parse(open(__ENV.DATA_FILE));

const created = new Counter("reservations_creees");
const conflicts = new Counter("reservations_refusees");

const HOUR = 60 * 60 * 1000;

function params(token, expectedStatuses) {
  return {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    responseCallback: http.expectedStatuses(...expectedStatuses),
  };
}

function pick(list) {
  return list[exec.scenario.iterationInTest % list.length];
}

function slot(index) {
  const start = data.firstSlot + index * HOUR;
  return {
    startAt: new Date(start).toISOString(),
    endAt: new Date(start + HOUR).toISOString(),
  };
}

function book(roomId, slotIndex, token, expectedStatuses = [201]) {
  const response = http.post(
    `${BASE_URL}/api/bookings`,
    JSON.stringify({ roomId, ...slot(slotIndex) }),
    params(token, expectedStatuses),
  );
  if (response.status === 201) created.add(1);
  if (response.status === 409) conflicts.add(1);
  check(response, { "statut attendu": (r) => expectedStatuses.includes(r.status) });
  return response;
}

function cancel(bookingId, token) {
  const response = http.del(`${BASE_URL}/api/bookings/${bookingId}`, null, params(token, [200]));
  check(response, { "statut attendu": (r) => r.status === 200 });
}

function checkAvailability() {
  const { startAt, endAt } = slot(exec.scenario.iterationInTest % 500);
  const query = `roomId=${pick(data.roomIds)}&startAt=${startAt}&endAt=${endAt}`;
  const response = http.get(
    `${BASE_URL}/api/bookings/availability?${query}`,
    params(pick(data.tokens), [200]),
  );
  check(response, {
    "statut attendu": (r) => r.status === 200,
    "disponibilité renvoyée": (r) => typeof r.json("available") === "boolean",
  });
}

function listRoomsWithAvailability() {
  // Les réservations préparées par run.ts occupent les créneaux 1 à 500.
  const { startAt, endAt } = slot(1 + (exec.scenario.iterationInTest % 500));
  const response = http.get(
    `${BASE_URL}/api/rooms?startAt=${startAt}&endAt=${endAt}`,
    params(pick(data.tokens), [200]),
  );
  check(response, {
    "statut attendu": (r) => r.status === 200,
    "une seule salle occupée": (r) => r.json().filter((room) => !room.available).length === 1,
  });
}

function listBookings(token, expectedLength) {
  const response = http.get(`${BASE_URL}/api/bookings/me`, params(token, [200]));
  check(response, {
    "statut attendu": (r) => r.status === 200,
    "historique complet": (r) =>
      expectedLength === undefined || r.json("#") === expectedLength,
  });
}

function constantRate(rate) {
  return {
    executor: "constant-arrival-rate",
    rate,
    timeUnit: "1s",
    duration: "15s",
    preAllocatedVUs: 50,
    maxVUs: 100,
  };
}

function ramp(stages) {
  return { executor: "ramping-vus", startVUs: 1, stages, gracefulRampDown: "5s" };
}

const CASES = {
  TP30: {
    scenario: constantRate(200),
    p95: 100,
    run() {
      const response = http.get(`${BASE_URL}/api/health`);
      check(response, { "statut attendu": (r) => r.status === 200 });
    },
  },
  TP31: { scenario: constantRate(100), p95: 200, run: checkAvailability },
  TP32: {
    scenario: constantRate(100),
    p95: 200,
    run: () => listBookings(pick(data.tokens), data.shortHistoryLength),
  },
  TP33: {
    scenario: constantRate(20),
    p95: 500,
    run: () => listBookings(data.heavyUserToken, data.longHistoryLength),
  },
  TP34: {
    scenario: constantRate(50),
    p95: 300,
    run() {
      const i = exec.scenario.iterationInTest;
      const rooms = data.roomIds;
      book(rooms[i % rooms.length], 1000 + Math.floor(i / rooms.length), pick(data.tokens));
    },
  },
  TP35: {
    scenario: constantRate(50),
    p95: 500,
    run: () => book(data.roomIds[0], 1000 + exec.scenario.iterationInTest, pick(data.tokens)),
  },
  TP36: {
    // 50 utilisateurs tentent chacun les 20 mêmes créneaux : une seule réussite par créneau.
    scenario: { executor: "per-vu-iterations", vus: 50, iterations: 20, maxDuration: "60s" },
    p95: 1000,
    thresholds: { reservations_creees: ["count==20"], reservations_refusees: ["count==980"] },
    run() {
      const token = data.tokens[(exec.vu.idInTest - 1) % data.tokens.length];
      book(data.roomIds[0], 1000 + exec.vu.iterationInScenario, token, [201, 409]);
    },
  },
  TP37: {
    scenario: {
      executor: "shared-iterations",
      vus: 10,
      iterations: data.cancellable.length,
      maxDuration: "60s",
    },
    p95: 300,
    run() {
      const booking = data.cancellable[exec.scenario.iterationInTest];
      cancel(booking.id, data.tokens[booking.owner]);
    },
  },
  TP38: {
    scenario: ramp([
      { duration: "5s", target: 50 },
      { duration: "15s", target: 50 },
      { duration: "5s", target: 0 },
    ]),
    p95: 500,
    run() {
      // Parcours réaliste : 60 % disponibilité, 30 % historique, 10 % réservation puis annulation.
      const i = exec.scenario.iterationInTest;
      const action = i % 10;
      const token = pick(data.tokens);
      if (action < 6) {
        checkAvailability();
      } else if (action < 9) {
        listBookings(token);
      } else {
        const response = book(pick(data.roomIds), 1000 + i, token);
        if (response.status === 201) cancel(response.json("id"), token);
      }
    },
  },
  TP39: {
    scenario: ramp([
      { duration: "5s", target: 5 },
      { duration: "2s", target: 100 },
      { duration: "10s", target: 100 },
      { duration: "3s", target: 5 },
    ]),
    p95: 1000,
    run: checkAvailability,
  },
  TP40: { scenario: constantRate(100), p95: 200, run: listRoomsWithAvailability },
};

const current = CASES[__ENV.CASE];
if (!current) throw new Error(`Cas de performance inconnu : ${__ENV.CASE}`);

export const options = {
  scenarios: { [__ENV.CASE]: current.scenario },
  thresholds: {
    checks: ["rate==1"],
    http_req_failed: ["rate==0"],
    http_req_duration: [`p(95)<${current.p95}`],
    dropped_iterations: ["count==0"],
    ...current.thresholds,
  },
  summaryTrendStats: ["avg", "med", "p(95)", "max"],
};

export default function () {
  current.run();
}

export function handleSummary(summary) {
  return { [__ENV.SUMMARY_FILE]: JSON.stringify(summary) };
}
