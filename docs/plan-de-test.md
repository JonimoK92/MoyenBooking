# Plan de test — EasyBooking (MoyenBooking)

## 1. Objet et périmètre

Ce plan décrit la stratégie de test de l'application de réservation de salles EasyBooking : ce qui est testé, avec quels outils, dans quel environnement, et comment chaque cas de test est identifié et tracé.

Le périmètre couvre les cinq fonctionnalités de l'application :

1. Créer un compte (inscription) ;
2. Se connecter (authentification et session par jeton JWT) ;
3. Consulter la liste des salles disponibles (avec filtres) ;
4. Réserver une salle pour un créneau horaire précis ;
5. Consulter ses réservations (historique et annulation).

Le frontend React n'est pas couvert par des tests automatisés (voir les limites dans le rapport qualité, § Limites). L'interface est vérifiée manuellement ; toute la logique métier, la persistance et la sécurité sont couvertes côté API.

## 2. Stratégie

Quatre types de tests sont mis en œuvre, chacun avec au moins dix cas identifiés :

| Type | Objectif | Outils | Identifiants | Exécution |
|---|---|---|---|---|
| Tests unitaires (TU) | Valider chaque couche isolément : validation Zod, services métier, hachage bcrypt, signature JWT, configuration | Jest + ts-jest, mocks des dépendances | TU01-TU62 (48 cas) | `npm test` |
| Tests d'intégration (TI) | Valider les interactions entre couches : routes HTTP + services + repositories, puis services + vraie base PostgreSQL | Jest, Supertest ; pour la base : PostgreSQL réel sur la base `_test` | TI01-TI63 (38 cas) | `npm test` (13 cas HTTP) et `npm run test:db` (25 cas base) |
| Tests de sécurité (TS) | Vérifier les protections : secrets, JWT, autorisation, injection SQL, révélations d'information | Jest + Supertest, mêmes environnements que TI | TS01-TS61 (27 cas) | `npm test` (25 cas) et `npm run test:db` (2 cas) |
| Tests de performance (TP) | Mesurer la latence et la robustesse sous charge, par route et en montée en charge | k6 (12 scénarios tagués, seuils par cas) | TP01-TP12 | `k6 run backend/perfs/*.perf.js` |

Les tests unitaires, HTTP et de sécurité tournent sans base : les repositories sont remplacés par des doubles de test, ce qui les rend rapides et déterministes. Les tests d'intégration base et certains tests de sécurité s'exécutent contre un vrai PostgreSQL 19 via la variable `DATABASE_TEST_URL`.

### Principe d'identification

Chaque cas porte un identifiant stable `TTnn` (T ∈ {T, I, S, P}) cité dans les tests et dans la fiche de tests, pour qu'un résultat d'exécution soit toujours rattachable à un cas du plan. Les plages sont réservées par fonctionnalité : 01-29 pour l'authentification (fonctionnalités 1 et 2), 30-59 pour les réservations (fonctionnalités 4 et 5), 60 et plus pour les salles (fonctionnalité 3).

## 3. Environnement de test

| Élément | Valeur |
|---|---|
| Runtime | Node.js (backend Express/TypeScript), PostgreSQL 19 local, port 5433 |
| Base de test | `moyenbooking_test` (`DATABASE_TEST_URL`), distincte de la base de développement, nom terminé par `_test` (vérifié avant toute écriture par la suite de tests) |
| Jeu de données | Créé et nettoyé par les suites elles-mêmes (utilisateurs, salles et réservations créés par l'API ou par SQL de test, tables vidées en fin de suite) |
| Charge | k6 v2.4.0 ; l'API est démarrée avec `DATABASE_URL` pointant vers la base de test afin que les campagnes n'écrivent jamais dans les données de développement |

Les campagnes de performance s'exécutent ainsi (depuis la racine du dépôt) :

```bash
# 1. Démarrer l'API sur la base de test (dotenv n'écrase pas les variables d'environnement)
cd backend
DATABASE_URL="postgresql://postgres:***@localhost:5433/moyenbooking_test" npx tsx src/server.ts

# 2. Semer une salle de test (psql) et récupérer son identifiant
psql "$DATABASE_URL" -t -A -q -c "INSERT INTO rooms (name, capacity, amenities) VALUES ('Salle Perf', 10, '{projecteur}') ON CONFLICT (name) DO UPDATE SET capacity = EXCLUDED.capacity RETURNING id;"

# 3. Lancer les campagnes
K6_BASE_URL=http://localhost:3000 k6 run backend/perfs/auth.perf.js
K6_BASE_URL=http://localhost:3000 k6 run backend/perfs/rooms.perf.js
K6_BASE_URL=http://localhost:3000 ROOM_ID=<uuid> k6 run backend/perfs/bookings.perf.js
K6_BASE_URL=http://localhost:3000 k6 run backend/perfs/stress.perf.js
```

## 4. Critères de succès

- 100 % des tests unitaires, d'intégration et de sécurité passent (`npm test` et `npm run test:db`) ;
- chaque scénario de performance respecte ses seuils : centiles de latence (p95) par cas, taux d'échec HTTP inférieur à 1 % en charge ;
- aucun test n'écrit dans la base de développement ;
- les exports d'exécution bruts sont conservés dans [`docs/exports/`](exports/).

## 5. Liste des cas de test

### 5.1 Tests unitaires (TU) — 48 cas

**Configuration de la base (TU01-TU04)**

| ID | Cas |
|---|---|
| TU01 | Accepte une base de test distincte dont le nom se termine par `_test` |
| TU02 | Refuse une URL de test qui pointe vers la base de développement |
| TU03 | Refuse une base de test sans suffixe `_test` |
| TU04 | Refuse une URL de test qui n'utilise pas le protocole PostgreSQL |

**Validation de l'authentification (TU05-TU13)**

| ID | Cas |
|---|---|
| TU05 | Accepte une inscription valide et normalise l'e-mail |
| TU06 | Refuse un nom d'utilisateur de moins de 3 caractères |
| TU07 | Refuse un nom d'utilisateur de plus de 50 caractères |
| TU08 | Refuse une adresse e-mail au format invalide |
| TU09 | Refuse un mot de passe de moins de 8 caractères |
| TU10 | Refuse un mot de passe de plus de 72 caractères |
| TU11 | Refuse un champ inconnu comme `userId` |
| TU12 | Accepte une connexion valide et normalise l'e-mail |
| TU13 | Refuse un mot de passe vide |

**Service d'authentification (TU14-TU22)**

| ID | Cas |
|---|---|
| TU14 | Hache le mot de passe avec bcrypt avant de l'enregistrer |
| TU15 | Renvoie un jeton et l'utilisateur sans jamais exposer le hash |
| TU16 | Refuse un e-mail déjà utilisé avec 409 `EMAIL_ALREADY_USED` |
| TU17 | Refuse un nom d'utilisateur déjà pris avec 409 `USERNAME_ALREADY_USED` |
| TU18 | Vérifie le mot de passe contre le hash stocké et renvoie jeton et utilisateur |
| TU19 | Produit un jeton JWT dont le sujet est l'identifiant de l'utilisateur |
| TU20 | Refuse un mot de passe erroné avec 401 `INVALID_CREDENTIALS` |
| TU21 | Vérifie quand même le hash même quand l'e-mail est inconnu |
| TU22 | Donne la même erreur pour e-mail inconnu et mot de passe erroné |

**Validation des réservations (TU30-TU35)**

| ID | Cas |
|---|---|
| TU30 | Accepte un créneau valide et convertit les dates en objets Date |
| TU31 | Refuse un créneau de durée nulle |
| TU32 | Refuse un créneau qui finit avant de commencer |
| TU33 | Refuse une date sans fuseau horaire |
| TU34 | Refuse un identifiant de salle qui n'est pas un UUID |
| TU35 | Refuse un champ `userId` pour que le client ne puisse pas choisir qui réserve |

**Service de réservation (TU36-TU52)**

| ID | Cas |
|---|---|
| TU36 | Réserve la salle pour l'utilisateur donné et renvoie la réservation enregistrée |
| TU37 | Refuse un créneau qui commence maintenant sans appeler le repository |
| TU38 | Transforme un créneau pris en erreur 409 `SLOT_UNAVAILABLE` |
| TU39 | Transforme une salle inconnue en erreur 404 `ROOM_NOT_FOUND` |
| TU40 | Indique qu'un créneau occupé n'est pas disponible |
| TU41 | Renvoie 404 pour une salle inconnue lors de la vérification de disponibilité |
| TU42 | Renvoie l'identifiant utilisateur porté par un jeton qu'il a signé |
| TU43 | Refuse un secret JWT de moins de 32 caractères |
| TU44 | Marque une réservation annulée comme `cancelled`, même si elle est dans le futur |
| TU45 | Marque comme `past` une réservation qui finit maintenant (créneau semi-ouvert) |
| TU46 | Marque comme `ongoing` une réservation qui commence maintenant |
| TU47 | Marque comme `upcoming` une réservation qui commence plus tard |
| TU48 | Liste uniquement les réservations de l'appelant et ajoute leur statut |
| TU49 | Annule avec l'identifiant de l'appelant et l'horloge du service |
| TU50 | Transforme une réservation inexistante ou d'un autre en erreur 404 `BOOKING_NOT_FOUND` |
| TU51 | Refuse une double annulation avec 409 `BOOKING_ALREADY_CANCELLED` |
| TU52 | Refuse d'annuler une réservation commencée avec 409 `BOOKING_ALREADY_STARTED` |

**Validation des salles (TU60-TU62)**

| ID | Cas |
|---|---|
| TU60 | Accepte une requête sans filtre et une requête avec filtres valides |
| TU61 | Refuse une capacité minimale non entière, nulle ou négative |
| TU62 | Refuse un filtre inconnu ou un équipement vide |

### 5.2 Tests d'intégration (TI) — 38 cas

**HTTP sans base (TI01-TI09, exécutés par `npm test`)**

| ID | Cas |
|---|---|
| TI01 | Endpoint de santé répond sans ouvrir de port dans les tests |
| TI02 | Inscrit un utilisateur et renvoie 201 avec un jeton et son profil |
| TI03 | Refuse un corps invalide avec 400 `VALIDATION_ERROR` et le détail des champs |
| TI04 | Refuse un e-mail déjà utilisé avec 409 `EMAIL_ALREADY_USED` |
| TI05 | Refuse un nom d'utilisateur déjà pris avec 409 `USERNAME_ALREADY_USED` |
| TI06 | Connecte un utilisateur avec le bon mot de passe grâce à un vrai hash bcrypt |
| TI07 | Refuse des identifiants erronés avec 401 `INVALID_CREDENTIALS` |
| TI08 | Le jeton obtenu à l'inscription permet d'accéder aux routes authentifiées |
| TI09 | Refuse un corps JSON malformé avec une erreur de requête propre |

**Sur la base PostgreSQL (TI10-TI46, exécutés par `npm run test:db`)**

| ID | Cas |
|---|---|
| TI10 | Inscrit un utilisateur : la ligne est persistée avec un hash bcrypt |
| TI11 | Refuse un e-mail déjà utilisé, même avec une casse différente |
| TI12 | Refuse un nom d'utilisateur déjà pris |
| TI13 | Connecte un utilisateur inscrit, avec un e-mail saisi dans une casse différente |
| TI14 | Refuse une connexion avec un mot de passe erroné |
| TI15 | Refuse une connexion pour un e-mail jamais inscrit avec la même erreur générique |
| TI16 | Le jeton d'inscription identifie l'utilisateur persisté sur une route authentifiée |
| TI17 | Le jeton d'inscription est signé avec le secret de l'application (pas celui des tests) |
| TI30 | Crée une réservation pour l'utilisateur connecté et la renvoie |
| TI31 | Refuse en 409 une réservation qui chevauche une réservation existante |
| TI32 | Accepte un créneau adjacent qui commence exactement à la fin du précédent |
| TI33 | Refuse un créneau qui englobe entièrement une réservation existante |
| TI34 | Accepte le même créneau dans une autre salle |
| TI35 | Libère le créneau d'une réservation annulée |
| TI36 | Renvoie 404 pour une salle inexistante |
| TI37 | Refuse un créneau passé sans l'enregistrer |
| TI38 | Indique la disponibilité avant et après une réservation |
| TI39 | N'accepte qu'une seule de 10 demandes simultanées sur le même créneau |
| TI40 | Renvoie une liste vide à un utilisateur sans réservation |
| TI41 | Liste les réservations passées et à venir avec salle, créneau et statut, les plus récentes d'abord |
| TI42 | Annule une réservation à venir, la garde dans l'historique et libère le créneau |
| TI43 | Refuse en 409 d'annuler deux fois la même réservation |
| TI44 | Refuse en 409 d'annuler une réservation passée |
| TI45 | Renvoie 404 pour l'annulation d'une réservation inexistante |
| TI46 | Ne laisse réussir qu'une seule de 5 annulations simultanées de la même réservation |

**Salles (TI60-TI63, exécutés par `npm test` avec repository simulé)**

| ID | Cas |
|---|---|
| TI60 | Liste les salles sans filtre |
| TI61 | Transmet les filtres capacité et équipement en paramètres de requête SQL |
| TI62 | Refuse un filtre invalide avec 400 `VALIDATION_ERROR` |
| TI63 | Renvoie un instant figé cohérent : l'horloge de test est bien injectée |

### 5.3 Tests de sécurité (TS) — 27 cas

| ID | Cas |
|---|---|
| TS01 | Ne renvoie jamais le hash du mot de passe dans les réponses d'inscription et de connexion |
| TS02 | Répond de façon identique pour un e-mail inconnu et un mot de passe erroné |
| TS03 | Stocke un hash bcrypt et jamais le mot de passe en clair |
| TS04 | Refuse côté serveur un mot de passe trop court, même sans validation client |
| TS05 | Produit un jeton HS256 dont le sujet est l'identifiant renvoyé |
| TS06 | Refuse un jeton falsifié |
| TS07 | Neutralise une tentative d'injection SQL dans l'e-mail sans erreur 500 |
| TS08 | Refuse un corps de plus de 10 ko |
| TS09 | Hache avec un coût bcrypt d'au moins 10 |
| TS30 | Refuse une réservation sans en-tête Authorization avant d'atteindre la base |
| TS31 | Refuse un schéma d'autorisation autre que Bearer |
| TS32 | Refuse un jeton signé avec un autre secret |
| TS33 | Refuse un jeton non signé utilisant l'algorithme « none » |
| TS34 | Refuse un jeton expiré |
| TS35 | Refuse un jeton bien signé dont le sujet n'est pas un identifiant utilisateur |
| TS36 | Refuse un `userId` dans le corps pour que personne ne réserve à la place d'un autre |
| TS37 | Refuse une tentative d'injection SQL dans `roomId` avant d'atteindre la base |
| TS38 | Refuse un corps de requête de plus de 10 ko |
| TS39 | Masque les erreurs internes de la base derrière une réponse 500 générique |
| TS40 | Exige une authentification pour vérifier la disponibilité d'une salle |
| TS41 | Exige une authentification pour lister ses réservations |
| TS42 | Exige une authentification pour annuler une réservation |
| TS43 | Refuse un identifiant de réservation non UUID avant d'atteindre la base |
| TS44 | Empêche d'annuler la réservation d'un autre utilisateur sans révéler son existence (base réelle) |
| TS45 | Ne liste jamais les réservations d'un autre utilisateur (base réelle) |
| TS60 | Exige une authentification pour lister les salles |
| TS61 | Refuse un jeton invalide sur la liste des salles |

### 5.4 Tests de performance (TP) — 12 cas (k6)

Les seuils tiennent compte du coût CPU de bcrypt (les routes d'authentification hachent à chaque requête) ; les autres routes doivent rester en dessous de quelques dizaines de millisecondes au p95.

| ID | Scénario | Charge | Seuil |
|---|---|---|---|
| TP01 | Connexion avec identifiants valides (200) | 3 VUs, 30 s | p95 < 1000 ms |
| TP02 | Connexion avec mauvais mot de passe (401) | 3 VUs, 30 s | p95 < 1000 ms |
| TP03 | Inscription d'un utilisateur unique (201) | 3 VUs, 30 s | p95 < 1000 ms |
| TP04 | Inscription avec corps invalide (400, réponse rapide sans bcrypt) | 3 VUs, 30 s | p95 < 150 ms |
| TP05 | Liste des salles sans filtre (200, authentifié) | 5 VUs, 30 s | p95 < 200 ms |
| TP06 | Liste des salles filtrée capacité + équipement (200) | 5 VUs, 30 s | p95 < 200 ms |
| TP07 | Liste des salles sans jeton (401) | 5 VUs, 30 s | p95 < 150 ms |
| TP08 | Vérification de disponibilité d'un créneau (200) | 3 VUs, 30 s | p95 < 250 ms |
| TP09 | Création d'une réservation sur un créneau unique par itération (201) | 3 VUs, 30 s | p95 < 400 ms |
| TP10 | Consultation de ses réservations (200) | 3 VUs, 30 s | p95 < 250 ms |
| TP11 | Annulation de la réservation créée dans la même itération (200) | 3 VUs, 30 s | p95 < 300 ms |
| TP12 | Montée en charge progressive 0 → 20 VUs (60 s) sur `/api/rooms` et `/api/health` | ramping 20 VUs | p95 < 800 ms et taux d'échec < 1 % |

Chaque requête porte un tag `case` (`TPxx_...`) qui permet à k6 d'évaluer les seuils par cas de test et non sur l'agrégat.

**Suite complémentaire (TP30-TP39)** : le dépôt contient aussi une campagne automatisée `npm run test:perf` ([`backend/tests/performance/`](../backend/tests/performance)) qui vide la base de test, recrée les données, démarre l'API sur un port libre et exécute dix autres scénarios k6 avec échec de la commande si un seuil n'est pas respecté. Les deux campagnes sont indépendantes et complémentaires ; la fiche de tests présente les résultats de TP01-TP12.

## 6. Traçabilité des exécutions

| Exécution | Export brut |
|---|---|
| `npm test` (86 tests : TU, TI01-09, TI60-63, TS) | [`docs/exports/npm-test.txt`](exports/npm-test.txt) |
| `npm run test:db` (27 tests : TI base, TS44-45) | [`docs/exports/test-db.txt`](exports/test-db.txt) |
| TP01-TP04 (authentification) | [`docs/exports/k6-TP01-TP04-auth.txt`](exports/k6-TP01-TP04-auth.txt) |
| TP05-TP07 (salles) | [`docs/exports/k6-TP05-TP07-rooms.txt`](exports/k6-TP05-TP07-rooms.txt) |
| TP08-TP11 (réservations) | [`docs/exports/k6-TP08-TP11-bookings.txt`](exports/k6-TP08-TP11-bookings.txt) |
| TP12 (montée en charge) | [`docs/exports/k6-TP12-stress.txt`](exports/k6-TP12-stress.txt) |

## 7. Gestion des anomalies

Toute divergence entre le comportement observé et le comportement attendu est enregistrée dans la fiche de tests avec son statut (ouvert, corrigé, validé). Les anomalies trouvées pendant la campagne sont décrites dans le rapport qualité avec le correctif associé.
