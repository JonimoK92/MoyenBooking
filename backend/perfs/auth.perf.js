// TP01-TP04 : performances des routes d'authentification.
// Lancement : K6_BASE_URL=http://localhost:3000 k6 run backend/perfs/auth.perf.js
import { sleep } from "k6";
import { check } from "k6";
import { registerAndLogin, login, api } from "./helpers.js";

export const options = {
  // bcrypt est volontairement coûteux : la charge reste faible (3 VUs) et
  // les seuils tiennent compte du coût CPU des hachages côté serveur.
  vus: 3,
  duration: "30s",
  thresholds: {
    "http_req_duration{case:TP01_login_ok}": ["p(95)<1000"],
    "http_req_duration{case:TP02_login_mauvais_mdp}": ["p(95)<1000"],
    "http_req_duration{case:TP03_register}": ["p(95)<1000"],
    "http_req_duration{case:TP04_register_invalide}": ["p(95)<150"],
    checks: ["rate>0.99"],
  },
};

// L'utilisateur de TP01 est créé une fois pour toutes dans setup().
export function setup() {
  return registerAndLogin("TP03_register");
}

export default function (data) {
  // TP01 : connexion avec identifiants valides.
  const ok = login(data.email, "MotDePasse123", "TP01_login_ok");
  check(ok, { "TP01 connexion 200": (r) => r.status === 200 });

  // TP02 : connexion avec un mauvais mot de passe (401 attendu).
  const bad = login(data.email, "MauvaisMotDePasse", "TP02_login_mauvais_mdp");
  check(bad, { "TP02 connexion 401": (r) => r.status === 401 });

  // TP03 : inscription complète d'un utilisateur unique.
  registerAndLogin("TP03_register");

  // TP04 : inscription invalide (email mal formé), réponse 400 rapide.
  const invalid = api("POST", "/api/auth/register", {
    body: { username: "perfinvalide", email: "pas-un-email", password: "court" },
    tag: "TP04_register_invalide",
  });
  check(invalid, { "TP04 inscription 400": (r) => r.status === 400 });

  sleep(1);
}
