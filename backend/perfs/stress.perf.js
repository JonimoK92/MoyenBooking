// TP12 : montée en charge progressive (60 secondes).
// Lancement : K6_BASE_URL=http://localhost:3000 k6 run backend/perfs/stress.perf.js
import { sleep } from "k6";
import { check } from "k6";
import { api, registerAndLogin } from "./helpers.js";

export const options = {
  scenarios: {
    montee_en_charge: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "20s", target: 20 },
        { duration: "30s", target: 20 },
        { duration: "10s", target: 0 },
      ],
    },
  },
  thresholds: {
    "http_req_duration{case:TP12_charge}": ["p(95)<800"],
    http_req_failed: ["rate<0.01"],
  },
};

export function setup() {
  return registerAndLogin("TP03_register");
}

export default function (data) {
  const rooms = api("GET", "/api/rooms", { token: data.token, tag: "TP12_charge" });
  check(rooms, { "TP12 salles 200": (r) => r.status === 200 });

  const health = api("GET", "/api/health", { tag: "TP12_charge" });
  check(health, { "TP12 santé 200": (r) => r.status === 200 });

  sleep(1);
}
