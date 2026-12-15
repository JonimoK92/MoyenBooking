// Outils partagés des scénarios k6. L'URL de l'API se règle avec K6_BASE_URL.
import http from "k6/http";
import { check } from "k6";

export const BASE_URL = __ENV.K6_BASE_URL || "http://localhost:3000";

/**
 * Inscrit un utilisateur unique (email inférable du compteur de temps) puis
 * le connecte, et renvoie { token, email }. Chaque requête porte le tag
 * `case` passé en argument pour alimenter les seuils par cas de test.
 */
export function registerAndLogin(tag) {
  const unique = `${__VU}-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const email = `perf-${unique}@test.local`;
  const username = `perf${unique.replace(/[^a-z0-9]/gi, "").slice(0, 30)}`;

  const registered = http.post(
    `${BASE_URL}/api/auth/register`,
    JSON.stringify({ username, email, password: "MotDePasse123" }),
    { headers: { "Content-Type": "application/json" }, tags: { case: tag } },
  );
  check(registered, { "inscription 201": (r) => r.status === 201 });

  const login = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email, password: "MotDePasse123" }),
    { headers: { "Content-Type": "application/json" }, tags: { case: tag } },
  );
  check(login, { "connexion 200": (r) => r.status === 200 });

  return { token: login.json("token"), email };
}

/** Connexion seule (pas d'inscription), utile pour TP01/TP02. */
export function login(email, password, tag) {
  return http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email, password }),
    { headers: { "Content-Type": "application/json" }, tags: { case: tag } },
  );
}

/** Requête JSON authentifiée ou non, taguée avec `case`. */
export function api(method, path, { token, body, tag } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return http.request(method, `${BASE_URL}${path}`, body ? JSON.stringify(body) : null, {
    headers,
    tags: { case: tag },
  });
}
