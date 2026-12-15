# Fiche de tests — EasyBooking (MoyenBooking)

## 1. Conditions d'exécution

| Élément | Valeur |
|---|---|
| Date d'exécution | 15 décembre 2026 |
| Environnement | Windows, Node.js, PostgreSQL 19 (port 5433), base de test `moyenbooking_test` |
| Versions | Jest 29, Supertest, k6 v2.4.0 |
| Campagnes | `npm test`, `npm run test:db`, 4 campagnes k6 (`backend/perfs/`) |

## 2. Synthèse

| Type de tests | Cas planifiés | Passés | Échecs | Export |
|---|---|---|---|---|
| Unitaires (TU) | 48 | 48 | 0 | [`exports/npm-test.txt`](exports/npm-test.txt) |
| Intégration (TI) | 38 | 38 | 0 | [`exports/npm-test.txt`](exports/npm-test.txt) + [`exports/test-db.txt`](exports/test-db.txt) |
| Sécurité (TS) | 27 | 27 | 0 | [`exports/npm-test.txt`](exports/npm-test.txt) + [`exports/test-db.txt`](exports/test-db.txt) |
| Performance (TP) | 12 | 12 | 0 | [`exports/k6-*.txt`](exports/) |
| **Total** | **125** | **125** | **0** | |

Exécutions Jest : `npm test` = 86 tests (13 suites, 8,7 s), `npm run test:db` = 27 tests (3 suites, 7,8 s). La description détaillée de chaque cas figure dans le [plan de test](plan-de-test.md), § 5. Une campagne complémentaire automatisée (`npm run test:perf`, cas TP30-TP39) existe par ailleurs dans [`backend/tests/performance/`](../backend/tests/performance).

## 3. Tests unitaires (TU) — résultat : 48/48

Toutes les assertions attendues sont vérifiées : refus des entrées invalides (TU05-TU13, TU30-TU35, TU60-TU62), comportement des services avec dépendances simulées (TU14-TU22, TU36-TU52), garde-fous de configuration (TU01-TU04).

| Plage | Domaine | Résultat | Observations |
|---|---|---|---|
| TU01-TU04 | Configuration base de test | 4/4 | Le refus de la base de développement est vérifié par URL et par `current_database()` |
| TU05-TU13 | Validation inscription / connexion | 9/9 | Normalisation de la casse de l'e-mail incluse |
| TU14-TU22 | Service d'authentification | 9/9 | Coût bcrypt et secret JWT de 32 caractères minimum vérifiés |
| TU30-TU35 | Validation des réservations | 6/6 | Dates ISO 8601 avec fuseau obligatoire, `userId` refusé |
| TU36-TU52 | Service de réservation | 17/17 | Statuts `upcoming`/`ongoing`/`past`/`cancelled` aux frontières du créneau semi-ouvert |
| TU60-TU62 | Validation des salles | 3/3 | Filtres capacité et équipement |

## 4. Tests d'intégration (TI) — résultat : 38/38

### 4.1 HTTP sans base (TI01-TI09, TI60-TI63) — 13/13

Routes et middleware testés avec Supertest et repository simulé : formats de réponses, codes d'erreur, enchaînement inscription → jeton → route authentifiée, filtres des salles transmis au repository, horloge injectée.

### 4.2 Base PostgreSQL réelle (TI10-TI46) — 25/25

Exécutés sur `moyenbooking_test` (tables vidées par la suite, jamais sur la base de développement). Points notables vérifiés :

- persistance effective des comptes avec hash bcrypt (TI10) ;
- unicité insensible à la casse de l'e-mail (TI11) ;
- règle anti-chevauchement au niveau SQL, y compris pour les créneaux adjacents (TI31, TI32) ;
- concurrence : sur 10 créations simultanées du même créneau, exactement 1 × 201 et 9 × 409 (TI39) ; sur 5 annulations simultanées, exactement 1 réussite (TI46).

## 5. Tests de sécurité (TS) — résultat : 27/27

| Plage | Domaine | Résultat |
|---|---|---|
| TS01-TS09 | Secrets, hachage, mots de passe | 9/9 |
| TS30-TS43 | JWT, autorisation, injection SQL, en-têtes | 14/14 |
| TS44-TS45 | Isolation entre utilisateurs (base réelle) | 2/2 |
| TS60-TS61 | Salles : authentification exigée | 2/2 |

Aucun cas ne révèle le hash du mot de passe, n'accepte un jeton falsifié, `alg: none` ou expiré, ni ne laisse passer une injection SQL. Les erreurs internes sont masquées derrière une réponse 500 générique (TS39) et la réservation d'un autre utilisateur est signalée 404 sans révéler son existence (TS44).

## 6. Tests de performance (TP) — résultat : 12/12

Campagnes exécutées contre l'API démarrée sur la base de test, avec une salle « Salle Perf » semée au préalable. Les centiles ci-dessous sont les valeurs réellement mesurées par k6 (exports bruts dans [`exports/`](exports/)).

| ID | Cas | Seuil | p(95) mesuré | Résultat |
|---|---|---|---|---|
| TP01 | Connexion valide | p95 < 1000 ms | 180 ms | Réussi |
| TP02 | Connexion, mauvais mot de passe | p95 < 1000 ms | 134 ms | Réussi |
| TP03 | Inscription | p95 < 1000 ms | 195 ms | Réussi |
| TP04 | Inscription invalide (400 sans bcrypt) | p95 < 150 ms | 65 ms | Réussi |
| TP05 | Liste des salles | p95 < 200 ms | 3,1 ms | Réussi |
| TP06 | Liste filtrée | p95 < 200 ms | 2,6 ms | Réussi |
| TP07 | Liste sans jeton (401) | p95 < 150 ms | 1,0 ms | Réussi |
| TP08 | Disponibilité d'un créneau | p95 < 250 ms | 6,7 ms | Réussi |
| TP09 | Création d'une réservation | p95 < 400 ms | 7,4 ms | Réussi |
| TP10 | Mes réservations | p95 < 250 ms | 5,9 ms | Réussi |
| TP11 | Annulation | p95 < 300 ms | 5,4 ms | Réussi |
| TP12 | Montée en charge (0 → 20 VUs, 60 s) | p95 < 800 ms, échecs < 1 % | 3,4 ms, 0 % d'échec (1802 requêtes) | Réussi |

Tous les checks fonctionnels k6 (codes HTTP attendus) ont réussi à 100 % sur les quatre campagnes ; aucun seuil n'a été franchi.

## 7. Anomalies relevées pendant la campagne

| Anomalie | Détection | Impact | Correctif | Statut |
|---|---|---|---|---|
| A1 — Requêtes de réservation simultanées renvoyaient 500 au lieu de 409 | TI39 (10 créations simultanées du même créneau) | Les perdants de la course recevaient une erreur serveur au lieu d'un conflit clair : les insertions simultanées s'interbloquaient dans l'index de la contrainte d'exclusion (SQLSTATE 40P01) et l'erreur remontait non traduite | Verrou `FOR NO KEY UPDATE` sur la ligne de la salle dans la requête d'insertion (les réservations d'une même salle passent l'une après l'autre, donc aucun interblocage) et `ON CONFLICT ON CONSTRAINT bookings_no_overlap DO NOTHING` : le conflit se traduit en 409 sans lever d'exception, donc sans fermer la connexion du pool à chaque refus | Corrigé et validé : TI39 passe en 0,3 s avec 9 × 409 observés ; le p95 mesuré par le cas TP36 de la campagne complémentaire est passé de 3 347 ms à environ 100-220 ms |

## 8. Conclusion

Les 125 cas planifiés ont été exécutés avec succès : les quatre familles de tests sont au vert, y compris les scénarios de concurrence et de charge. Une anomalie de concurrence (A1) a été détectée par les tests, corrigée puis revalidée par une nouvelle exécution complète dont les exports remplacent les précédents.
