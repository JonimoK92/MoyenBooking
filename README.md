# MoyenBooking

Mini-application de réservation de salles (projet du module Tests logiciels).

## Base de données

Le schéma PostgreSQL se trouve dans [`backend/db/schema.sql`](backend/db/schema.sql). Il nécessite PostgreSQL 13 ou plus récent et l'extension `btree_gist` (créée par le script). Le script est idempotent : on peut le relancer sans erreur.

### Appliquer le schéma

Aucun client `psql` n'est nécessaire : le script utilise le module Node `pg` du backend.

1. Créer deux bases PostgreSQL vides, par exemple avec pgAdmin ou en SQL : `CREATE DATABASE moyenbooking;` puis `CREATE DATABASE moyenbooking_test;`.
2. Copier `backend/.env.example` en `backend/.env` (ce fichier est ignoré par Git : ne jamais le commiter), puis renseigner :
   - `DATABASE_URL` et `DATABASE_TEST_URL`, les adresses des deux bases. Pour un PostgreSQL local sans SSL, retirer `?sslmode=require` ;
   - `JWT_SECRET`, avec le résultat de `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
3. Depuis le dossier `backend` :

```bash
npm install
npm run db:schema        # base de développement (DATABASE_URL)
npm run db:schema:test   # base de test (DATABASE_TEST_URL)
npm run db:seed          # salles de départ dans la base de développement
```

`db:schema:test` refuse de s'exécuter si `DATABASE_TEST_URL` est absente, pointe vers la même base que `DATABASE_URL`, ou si le nom de la base ne se termine pas par `_test`.

`db:seed` ajoute les cinq salles de [`backend/db/seed.sql`](backend/db/seed.sql). Sans cette étape, la liste des salles est vide. On peut relancer la commande : une salle qui existe déjà n'est ni dupliquée ni modifiée.

### Démarrer l'application

Lancer l'API dans un premier terminal, depuis le dossier `backend` :

```bash
npm run dev      # API sur http://localhost:3000
```

Puis lancer l'interface dans un second terminal (voir [Frontend](#frontend)), ouvrir `http://localhost:5173` et créer un compte.

### Contenu du schéma

Tables :

- `users` : comptes utilisateurs ; l'unicité de l'e-mail ignore la casse ; seul le hash bcrypt du mot de passe est stocké.
- `rooms` : salles (nom, capacité, équipements). La disponibilité n'est pas stockée : elle est calculée à partir des réservations actives.
- `bookings` : réservations. Les créneaux sont semi-ouverts `[début, fin)` : 10h-11h et 11h-12h ne se chevauchent pas. Une annulation renseigne `cancelled_at` (la réservation reste dans l'historique et libère le créneau).

Règle anti-chevauchement : la contrainte `bookings_no_overlap` (`EXCLUDE USING gist`) interdit, dans PostgreSQL lui-même, deux réservations actives qui se chevauchent sur la même salle. Elle protège aussi contre les requêtes simultanées. L'API insère avec `ON CONFLICT ON CONSTRAINT bookings_no_overlap DO NOTHING` et répond 409 si rien n'a été inséré. Le refus des créneaux dans le passé est vérifié côté serveur (une contrainte `CHECK` ne peut pas utiliser `now()`).

Verrou par salle : la contrainte seule garantit l'absence de doublon, mais des insertions simultanées sur le même créneau peuvent s'attendre mutuellement (deadlock `40P01`, constaté par TI39). L'insertion verrouille donc la ligne de la salle (`FOR NO KEY UPDATE`) : les réservations d'une même salle passent l'une après l'autre et les perdantes reçoivent un 409. Les autres salles ne sont pas bloquées.

Pourquoi `ON CONFLICT` plutôt que d'intercepter l'erreur `23P01` : `pool.query` ferme la connexion PostgreSQL dès qu'une requête échoue, donc chaque refus obligeait à en rouvrir une. Mesuré par TP36 sur la machine de développement : p95 de 3 347 ms avant, 103 à 223 ms après.

## Variables d'environnement (`backend/.env`)

| Variable | Rôle |
|---|---|
| `PORT` | Port d'écoute de l'API (3000 par défaut). |
| `FRONTEND_URL` | Adresse de l'interface autorisée à appeler l'API depuis un navigateur (`http://localhost:5173` par défaut). |
| `DATABASE_URL` | Base PostgreSQL de développement. |
| `DATABASE_TEST_URL` | Base PostgreSQL de test : différente de `DATABASE_URL`, nom terminé par `_test`. |
| `JWT_SECRET` | Secret de signature des jetons, 32 caractères minimum. L'API refuse de démarrer sans lui. |

## Authentification et session

- L'API utilise des **jetons JWT** signés en HS256 avec `JWT_SECRET`, transmis dans l'en-tête `Authorization: Bearer <jeton>`. Le jeton contient l'identifiant de l'utilisateur (`sub`) et expire au bout d'une heure.
- L'identité de l'utilisateur vient **uniquement** du jeton vérifié, jamais du corps ni des paramètres de la requête (un champ `userId` envoyé par le client est refusé).
- Seul l'algorithme HS256 est accepté : un jeton non signé (`alg: none`), signé avec un autre secret, expiré ou dont le `sub` n'est pas un UUID est refusé (401).
- Les jetons sont sans état côté serveur : la déconnexion consiste à supprimer le jeton côté client ; il reste techniquement valide jusqu'à son expiration (1 h).
- Aucun cookie d'authentification n'est utilisé : le navigateur n'envoie jamais le jeton tout seul, il n'y a donc pas de risque CSRF à couvrir.
- Les routes d'inscription et de connexion (fonctionnalités 1 et 2) produisent ce jeton avec `signAccessToken` (`backend/src/auth/tokens.ts`).
- Les mots de passe sont hachés avec **bcrypt** (module natif `bcrypt`, coût 10, qui calcule hors du fil principal pour ne pas bloquer les autres requêtes) : seul le hash est stocké, jamais le mot de passe en clair. Un hash corrompu ou inconnu est traité comme un échec de connexion, pas comme une erreur serveur.
- À la connexion, l'erreur `401 INVALID_CREDENTIALS` est **identique** que l'e-mail soit inconnu ou que le mot de passe soit faux (une comparaison bcrypt est même effectuée sur un hash factice quand l'e-mail est inconnu), pour empêcher l'énumération de comptes.

## Frontend

Application React + Vite dans [`frontend/`](frontend). Elle consomme l'API via un module partagé (`src/api/client.ts`) qui ajoute le jeton JWT de la session à chaque requête et traduit les erreurs `{ error: { code, message } }` en messages affichables.

```bash
cd frontend
npm install
npm run dev      # interface de développement (http://localhost:5173 par défaut)
```

L'URL de l'API se règle avec `VITE_API_URL` (fichier `frontend/.env`, par exemple `VITE_API_URL=http://localhost:3000`) ; par défaut `http://localhost:3000`.

Le navigateur n'autorise ces appels que si l'API accepte l'adresse de l'interface (CORS). Si Vite démarre sur un autre port que 5173, ou si l'interface est ouverte avec `127.0.0.1`, indiquer l'adresse exacte dans `FRONTEND_URL` (`backend/.env`) puis redémarrer l'API.

L'interface couvre les fonctionnalités 1 à 5 : inscription et connexion (`src/pages/SignupPage.tsx`, `src/pages/LoginPage.tsx`), liste des salles avec leur disponibilité sur un créneau et des filtres capacité et équipement (`src/pages/RoomsPage.tsx`), réservation d'un créneau avec vérification puis étape de confirmation (`src/pages/BookingPage.tsx`), et historique des réservations avec annulation (`src/pages/MyBookingsPage.tsx`). La barre de navigation est un composant partagé (`src/components/NavBar.tsx`) ; les accès API passent par `src/api/`.

La session (jeton + profil) est conservée dans le `localStorage` ; la déconnexion supprime le jeton côté client (il reste valide côté serveur jusqu'à son expiration, 1 h).

## API

Toutes les erreurs ont la forme `{ "error": { "code": "...", "message": "..." } }` ; les erreurs de validation ajoutent `details`. Les erreurs internes renvoient un message générique (500) sans détail technique.

Les dates sont au format ISO 8601 **avec fuseau horaire** (`2030-01-02T10:00:00Z` ou `2030-01-02T11:00:00+01:00`).

### `POST /api/auth/register` (publique)

Crée un compte. Corps : `{ "username": "alice", "email": "alice@example.com", "password": "..." }`.

| Code | Cas |
|---|---|
| 201 | Compte créé ; renvoie `{ "token", "user": { "id", "username", "email" } }` (jamais le hash) |
| 400 `VALIDATION_ERROR` | Corps invalide : nom d'utilisateur hors 3-50 caractères, e-mail malformé, mot de passe hors 8-72 caractères, champ inconnu |
| 409 `EMAIL_ALREADY_USED` | Un compte existe déjà avec cette adresse (unicité insensible à la casse) |
| 409 `USERNAME_ALREADY_USED` | Nom d'utilisateur déjà pris |
| 413 | Corps de plus de 10 ko |

### `POST /api/auth/login` (publique)

Connecte un utilisateur. Corps : `{ "email": "alice@example.com", "password": "..." }`.

| Code | Cas |
|---|---|
| 200 | Connexion réussie ; renvoie `{ "token", "user": { "id", "username", "email" } }` |
| 400 `VALIDATION_ERROR` | Corps invalide |
| 401 `INVALID_CREDENTIALS` | E-mail inconnu **ou** mot de passe erroné (même message dans les deux cas) |

Le jeton renvoyé s'utilise ensuite dans l'en-tête `Authorization: Bearer <jeton>` sur les routes authentifiées.

### `GET /api/rooms` (authentifiée)

Liste les salles, triées par nom. Filtres facultatifs : `?minCapacity=12` (capacité minimale) et `?amenity=vidéoprojecteur` (équipement exact).

Avec `?startAt=&endAt=` (dates ISO 8601 avec fuseau, toujours ensemble), chaque salle contient aussi `available` : `true` si elle est libre sur tout le créneau. La réponse ne dit jamais qui a réservé.

| Code | Cas |
|---|---|
| 200 | Tableau de salles : `{ "id", "name", "capacity", "amenities": [] }`, avec `"available"` si un créneau est demandé |
| 400 `VALIDATION_ERROR` | Filtre invalide (capacité non entière, nulle ou négative, filtre inconnu, créneau incomplet ou inversé) |
| 400 `SLOT_IN_PAST` | Le créneau ne commence pas dans le futur |
| 401 `UNAUTHENTICATED` | Jeton absent ou invalide |

La disponibilité d'une salle n'est pas stockée : elle est calculée à partir des réservations actives. Pour une seule salle, utiliser `GET /api/bookings/availability`.

### `GET /api/health`

Renvoie `200 { "status": "ok" }`.

### `GET /api/bookings/availability?roomId=&startAt=&endAt=` (authentifiée)

Indique si la salle est libre sur le créneau : `200 { "roomId", "startAt", "endAt", "available": true|false }`.

### `POST /api/bookings` (authentifiée)

Réserve une salle pour l'utilisateur connecté. Corps : `{ "roomId": "<uuid>", "startAt": "<date>", "endAt": "<date>" }`.

| Code | Cas |
|---|---|
| 201 | Réservation créée (format décrit ci-dessous, `status` vaut `upcoming`) |
| 400 `VALIDATION_ERROR` | Corps invalide (UUID, dates sans fuseau, fin ≤ début, champ inconnu comme `userId`) |
| 400 `SLOT_IN_PAST` | Le créneau ne commence pas dans le futur |
| 401 `UNAUTHENTICATED` | Jeton absent ou invalide |
| 404 `ROOM_NOT_FOUND` | Salle inexistante |
| 409 `SLOT_UNAVAILABLE` | Le créneau chevauche une réservation active de la salle |
| 413 | Corps de plus de 10 ko |

### Format d'une réservation

```json
{
  "id": "<uuid>", "roomId": "<uuid>", "roomName": "Salle Turing",
  "startAt": "2030-01-02T10:00:00.000Z", "endAt": "2030-01-02T11:00:00.000Z",
  "createdAt": "...", "cancelledAt": null, "status": "upcoming"
}
```

`status` est calculé au moment de la requête : `cancelled` (annulée), `past` (fin ≤ maintenant), `ongoing` (en cours) ou `upcoming` (à venir).

### `GET /api/bookings/me` (authentifiée)

Renvoie `200` avec la liste des réservations **de l'utilisateur connecté uniquement** (passées, en cours, à venir et annulées), de la plus récente à la plus ancienne selon la date de début.

### `DELETE /api/bookings/:bookingId` (authentifiée)

Annule une réservation de l'utilisateur connecté. L'annulation renseigne `cancelledAt` : la réservation reste dans l'historique et le créneau redevient disponible.

| Code | Cas |
|---|---|
| 200 | Réservation annulée (`status` vaut `cancelled`) |
| 400 `VALIDATION_ERROR` | Identifiant qui n'est pas un UUID |
| 401 `UNAUTHENTICATED` | Jeton absent ou invalide |
| 404 `BOOKING_NOT_FOUND` | Réservation inexistante **ou appartenant à un autre utilisateur** (son existence n'est pas révélée) |
| 409 `BOOKING_ALREADY_CANCELLED` | Réservation déjà annulée |
| 409 `BOOKING_ALREADY_STARTED` | Réservation commencée ou passée |

Le contrôle du propriétaire, de l'état « non annulée » et de l'état « pas encore commencée » se fait dans une seule requête `UPDATE` conditionnelle : deux annulations simultanées de la même réservation ne peuvent pas réussir toutes les deux.

## Tests

Depuis le dossier `backend` :

```bash
npm test          # tests unitaires (TU), sécurité (TS) et intégration HTTP sans base
npm run test:db   # tests d'intégration et de sécurité sur la base de test PostgreSQL
npm run test:perf # tests de performance k6 sur la base de test (TP30 à TP40, environ 5 minutes)
```

`npm test` n'a besoin d'aucune base de données. `npm run test:db` exige `DATABASE_URL` et `DATABASE_TEST_URL` dans `backend/.env` ; avant toute écriture, il vérifie que la base de test est distincte, que son nom se termine par `_test` (dans l'URL et via `current_database()`), applique le schéma puis vide les tables `bookings`, `rooms` et `users` de cette base uniquement. **Ne jamais pointer `DATABASE_TEST_URL` vers une base contenant des données à conserver.**

### Tests de performance

Prérequis : [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) (`winget install GrafanaLabs.k6`) et la même configuration que `test:db`. Si `k6` n'est pas dans le `PATH`, indiquer son chemin dans la variable `K6_PATH`.

Pour chaque cas, `npm run test:perf` vide la base de test, recrée les mêmes données, démarre l'API sur un port libre et lance k6. La commande échoue si un seuil n'est pas respecté. Les scénarios et leurs seuils sont dans [`scenarios.js`](backend/tests/performance/scenarios.js), les mesures de la dernière exécution complète dans [`resultats.md`](backend/tests/performance/resultats.md). Pour ne lancer que certains cas, sans modifier ce rapport : `npm run test:perf -- TP36 TP38`.

Les mesures dépendent de la machine : k6, l'API et PostgreSQL y tournent ensemble, sans latence réseau.

Numérotation des cas : TU (unitaires), TI (intégration), TP (performance), TS (sécurité). Plages réservées par fonctionnalité pour TU, TI et TS : 01-29 pour les fonctionnalités 1 et 2, 30-59 pour les fonctionnalités 4 et 5, 60 et plus pour la fonctionnalité 3.

## Tests de performance par cas de test (k6)

En complément de `npm run test:perf`, les scénarios [`backend/perfs/`](backend/perfs) couvrent chaque route avec un seuil de latence par cas (TP01 à TP12) ; ils ont servi aux campagnes documentées dans [`docs/fiche-de-tests.md`](docs/fiche-de-tests.md). Les requêtes d'authentification intègrent le coût CPU de bcrypt, leurs seuils sont donc plus souples.

```bash
# 1. Démarrer l'API sur la base de test, pour ne jamais écrire dans la base de développement
cd backend
DATABASE_URL="$DATABASE_TEST_URL" npx tsx src/server.ts

# 2. Depuis un autre terminal : semer une salle et récupérer son identifiant
psql "$DATABASE_TEST_URL" -t -A -q -c "INSERT INTO rooms (name, capacity, amenities) VALUES ('Salle Perf', 10, '{projecteur}') ON CONFLICT (name) DO UPDATE SET capacity = EXCLUDED.capacity RETURNING id;"

# 3. Lancer les campagnes (k6 installé séparément : https://k6.io)
K6_BASE_URL=http://localhost:3000 k6 run backend/perfs/auth.perf.js      # TP01-TP04
K6_BASE_URL=http://localhost:3000 k6 run backend/perfs/rooms.perf.js     # TP05-TP07
K6_BASE_URL=http://localhost:3000 ROOM_ID=<uuid-de-la-salle> k6 run backend/perfs/bookings.perf.js   # TP08-TP11
K6_BASE_URL=http://localhost:3000 k6 run backend/perfs/stress.perf.js    # TP12
```

`bookings.perf.js` exige `ROOM_ID` et crée des réservations sur des créneaux uniques par campagne (décalés depuis 2030-01-02 d'après l'horodatage du lancement) pour rester reproductible sans conflit entre deux exécutions.

## Documentation des tests

- [`docs/plan-de-test.md`](docs/plan-de-test.md) : périmètre, stratégie, risques, couverture des exigences et environnement ;
- [`docs/fiche-de-tests.md`](docs/fiche-de-tests.md) : les 150 cas automatisés et les 9 tests manuels, avec leurs résultats, et les anomalies ;
- [`docs/rapport-qualite.md`](docs/rapport-qualite.md) : synthèse qualité et limites ;
- [`docs/exports/`](docs/exports) : sorties brutes des exécutions (Jest et k6) ;
- [`docs/captures/`](docs/captures) : captures d'écran des tests manuels de l'interface.
