// TP05-TP07 : performances de la consultation des salles.
// Lancement : K6_BASE_URL=http://localhost:3000 k6 run backend/perfs/rooms.perf.js
import { sleep } from "k6";
import { check } from "k6";
import { api, registerAndLogin } from "./helpers.js";

export const options = {
  vus: 5,
  duration: "30s",
  thresholds: {
    "http_req_duration{case:TP05_liste_salles}": ["p(95)<200"],
    "http_req_duration{case:TP06_liste_filtree}": ["p(95)<200"],
    "http_req_duration{case:TP07_salles_sans_jeton}": ["p(95)<150"],
    checks: ["rate>0.99"],
  },
};

export function setup() {
  return registerAndLogin("TP03_register");
}

export default function (data) {
  // TP05 : liste complète des salles (authentifié).
  const all = api("GET", "/api/rooms", { token: data.token, tag: "TP05_liste_salles" });
  check(all, { "TP05 salles 200": (r) => r.status === 200 });

  // TP06 : liste filtrée (capacité minimale + commodité).
  const filtered = api("GET", "/api/rooms?minCapacity=2&amenity=projecteur", {
    token: data.token,
    tag: "TP06_liste_filtree",
  });
  check(filtered, { "TP06 filtrage 200": (r) => r.status === 200 });

  // TP07 : accès sans jeton, refusé en 401 rapide (route derrière authenticate).
  const denied = api("GET", "/api/rooms", { tag: "TP07_salles_sans_jeton" });
  check(denied, { "TP07 salles 401": (r) => r.status === 401 });

  sleep(1);
}
