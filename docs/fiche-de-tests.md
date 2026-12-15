# Fiche de tests MoyenBooking

Résultats de l'exécution du 15 décembre 2026 à 22:48, sur la branche `fix/bcrypt-blocking-backend`. Le contexte et la méthode sont décrits dans le [plan de test](plan-de-test.md).

## Bilan

| Type | Cas exécutés | Réussis | Échoués |
|---|---|---|---|
| Tests unitaires (TU) | 53 | 53 | 0 |
| Tests d'intégration (TI) | 45 | 45 | 0 |
| Tests de sécurité (TS) | 29 | 29 | 0 |
| Tests de performance (TP) | 23 | 23 | 0 |
| **Total** | **150** | **150** | **0** |

Ces tests portent sur l'API. Les 9 tests manuels de l'interface réussissent aussi (voir plus bas).

Exports bruts (chemins locaux raccourcis) : [tests sans base](exports/npm-test.txt), [tests sur la base PostgreSQL](exports/test-db.txt), performance [TP01 à TP04](exports/k6-TP01-TP04-auth.txt), [TP05 à TP07](exports/k6-TP05-TP07-rooms.txt), [TP08 à TP11](exports/k6-TP08-TP11-bookings.txt), [TP12](exports/k6-TP12-stress.txt) et [TP30 à TP40](../backend/tests/performance/resultats.md).

## Tests unitaires

### Configuration de la base

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TU01 | Accepte une base de test distincte dont le nom finit par _test | URL de test distincte, nom finissant par `_test` | URL acceptée | Réussi | 1 ms |
| TU02 | Refuse une URL de test qui vise la base de développement | URL de test identique à celle de développement | Erreur explicite | Réussi | 26 ms |
| TU03 | Refuse une base de test sans le suffixe _test | Base de test nommée `moyenbooking-testing` | Erreur explicite | Réussi | 1 ms |
| TU04 | Refuse un protocole autre que PostgreSQL | URL de test en `mongodb://` | Erreur explicite | Réussi | 0 ms |

### Inscription et connexion (fonctionnalités 1 et 2)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TU05 | Accepte une inscription valide et normalise l'e-mail (minuscules, sans espaces) | E-mail avec majuscules et espaces | Données acceptées, e-mail en minuscules sans espaces | Réussi | 1 ms |
| TU06 | Refuse un nom d'utilisateur de moins de 3 caractères | Nom d'utilisateur `ab` | Validation refusée | Réussi | 0 ms |
| TU07 | Refuse un nom d'utilisateur de plus de 50 caractères | Nom d'utilisateur de 51 caractères | Validation refusée | Réussi | 0 ms |
| TU08 | Refuse une adresse e-mail au format invalide | E-mail `pas-un-email` | Validation refusée | Réussi | 0 ms |
| TU09 | Refuse un mot de passe de moins de 8 caractères | Mot de passe de 7 caractères | Validation refusée | Réussi | 0 ms |
| TU10 | Refuse un mot de passe de plus de 72 caractères (limite bcrypt) | Mot de passe de 73 caractères | Validation refusée | Réussi | 1 ms |
| TU11 | Refuse un champ inconnu comme userId (le client ne choisit pas son identité) | Champ `userId` ajouté à l'inscription | Validation refusée | Réussi | 0 ms |
| TU12 | Accepte une connexion valide et normalise l'e-mail | E-mail avec majuscules et espaces, mot de passe non vide | Données acceptées, e-mail normalisé | Réussi | 0 ms |
| TU13 | Refuse un mot de passe vide | Mot de passe vide à la connexion | Validation refusée | Réussi | 0 ms |
| TU14 | Hache le mot de passe avec bcrypt avant de l'enregistrer | Inscription valide, hachage simulé | Le repository reçoit le hash, pas le mot de passe | Réussi | 2 ms |
| TU15 | Renvoie un jeton et l'utilisateur sans jamais exposer le hash | Inscription valide | Jeton et profil renvoyés, hash absent | Réussi | 0 ms |
| TU16 | Refuse un e-mail déjà utilisé avec 409 EMAIL_ALREADY_USED | Le repository signale un e-mail pris | Erreur 409 `EMAIL_ALREADY_USED` | Réussi | 0 ms |
| TU17 | Refuse un nom d'utilisateur déjà pris avec 409 USERNAME_ALREADY_USED | Le repository signale un nom pris | Erreur 409 `USERNAME_ALREADY_USED` | Réussi | 0 ms |
| TU18 | Vérifie le mot de passe contre le hash stocké et renvoie jeton et utilisateur | Utilisateur connu, bon mot de passe | Comparaison avec le hash stocké, jeton renvoyé | Réussi | 1 ms |
| TU19 | Produit un jeton JWT dont le sujet est l'identifiant de l'utilisateur | Connexion réussie | Le sujet du jeton est l'identifiant de l'utilisateur | Réussi | 0 ms |
| TU20 | Refuse un mot de passe erroné avec 401 INVALID_CREDENTIALS | Utilisateur connu, mauvais mot de passe | Erreur 401 `INVALID_CREDENTIALS` | Réussi | 0 ms |
| TU21 | Vérifie quand même le hash même quand l'e-mail est inconnu (temps de réponse identique) | E-mail inconnu | Erreur 401 et comparaison bcrypt quand même effectuée | Réussi | 1 ms |
| TU22 | Donne la même erreur pour e-mail inconnu et mot de passe erroné (pas d'énumération) | E-mail inconnu, puis mauvais mot de passe | Statut, code et message identiques | Réussi | 0 ms |

### Accès depuis l'interface (CORS)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TU23 | Utilise l'adresse de développement de Vite par défaut | `FRONTEND_URL` absente | `http://localhost:5173` | Réussi | 1 ms |
| TU24 | Ne garde que l'origine de FRONTEND_URL, sans barre finale ni chemin | Adresse avec un chemin et une barre finale | Seule l'origine est gardée | Réussi | 0 ms |
| TU25 | Refuse une adresse FRONTEND_URL invalide ou non HTTP | `*`, puis une adresse `ftp://` | Erreur explicite | Réussi | 24 ms |

### Réservation et historique (fonctionnalités 4 et 5)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TU30 | Accepte un créneau valide et convertit les dates en objets Date | 10h-11h en `+01:00` | Dates converties en 9h-10h UTC | Réussi | 0 ms |
| TU31 | Refuse un créneau de durée nulle | Début = fin | Refus sur le champ `endAt` | Réussi | 0 ms |
| TU32 | Refuse un créneau qui finit avant de commencer | Début 11h, fin 10h | Validation refusée | Réussi | 0 ms |
| TU33 | Refuse une date sans fuseau horaire | Dates sans fuseau | Validation refusée | Réussi | 0 ms |
| TU34 | Refuse un identifiant de salle qui n'est pas un UUID | `roomId` = `42` | Validation refusée | Réussi | 0 ms |
| TU35 | Refuse un champ userId pour que le client ne puisse pas choisir qui réserve | Champ `userId` ajouté à la réservation | Validation refusée | Réussi | 1 ms |
| TU36 | Réserve la salle pour l'utilisateur donné et renvoie la réservation enregistrée | Créneau futur, salle libre | Réservation renvoyée avec le statut `upcoming` | Réussi | 1 ms |
| TU37 | Refuse un créneau qui commence maintenant sans appeler le repository | Créneau qui commence à l'instant présent | Erreur 400 `SLOT_IN_PAST`, repository non appelé | Réussi | 1 ms |
| TU38 | Transforme un créneau pris en erreur 409 SLOT_UNAVAILABLE | Le repository signale un créneau pris | Erreur 409 `SLOT_UNAVAILABLE` | Réussi | 0 ms |
| TU39 | Transforme une salle inconnue en erreur 404 ROOM_NOT_FOUND | Le repository signale une salle inconnue | Erreur 404 `ROOM_NOT_FOUND` | Réussi | 0 ms |
| TU40 | Indique qu'un créneau occupé n'est pas disponible | Créneau occupé | `false` | Réussi | 0 ms |
| TU41 | Renvoie 404 pour une salle inconnue lors de la vérification de disponibilité | Disponibilité d'une salle inconnue | Erreur 404 `ROOM_NOT_FOUND` | Réussi | 0 ms |
| TU42 | Renvoie l'identifiant utilisateur porté par un jeton qu'il a signé | Jeton signé puis vérifié avec le même secret | Identifiant d'origine | Réussi | 1 ms |
| TU43 | Refuse un secret JWT de moins de 32 caractères | `JWT_SECRET` trop court | Erreur explicite | Réussi | 53 ms |
| TU44 | Marque une réservation annulée comme cancelled, même si elle est dans le futur | Réservation future annulée | `cancelled` | Réussi | 0 ms |
| TU45 | Marque comme past une réservation qui finit maintenant (créneau semi-ouvert) | Fin = maintenant | `past` | Réussi | 0 ms |
| TU46 | Marque comme ongoing une réservation qui commence maintenant | Début = maintenant | `ongoing` | Réussi | 0 ms |
| TU47 | Marque comme upcoming une réservation qui commence plus tard | Début après maintenant | `upcoming` | Réussi | 0 ms |
| TU48 | Liste uniquement les réservations de l'appelant et ajoute leur statut | Une réservation future et une passée | Recherche par l'identifiant de l'appelant, statuts `upcoming` et `past` | Réussi | 0 ms |
| TU49 | Annule avec l'identifiant de l'appelant et l'horloge du service | Annulation acceptée | Identifiant et horloge transmis, statut `cancelled` | Réussi | 0 ms |
| TU50 | Transforme une réservation inexistante ou d'un autre en erreur 404 BOOKING_NOT_FOUND | Réservation introuvable | Erreur 404 `BOOKING_NOT_FOUND` | Réussi | 0 ms |
| TU51 | Refuse une double annulation avec 409 BOOKING_ALREADY_CANCELLED | Réservation déjà annulée | Erreur 409 `BOOKING_ALREADY_CANCELLED` | Réussi | 0 ms |
| TU52 | Refuse d'annuler une réservation commencée avec 409 BOOKING_ALREADY_STARTED | Réservation déjà commencée | Erreur 409 `BOOKING_ALREADY_STARTED` | Réussi | 0 ms |

### Salles (fonctionnalité 3)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TU60 | Accepte une requête sans filtre et une requête avec filtres valides | Aucun filtre, puis capacité 10 et vidéoprojecteur | Filtres acceptés, capacité convertie en nombre | Réussi | 2 ms |
| TU61 | Refuse une capacité minimale non entière, nulle ou négative | Capacités `abc`, `0`, `-3` et `2.5` | Validation refusée | Réussi | 1 ms |
| TU62 | Refuse un filtre inconnu ou un équipement vide | Filtre `roomId`, puis équipement vide | Validation refusée | Réussi | 1 ms |
| TU63 | Convertit les dates d'un créneau valide | Créneau 10h-11h | Dates converties | Réussi | 0 ms |
| TU64 | Refuse un créneau incomplet, inversé ou sans fuseau horaire | Début seul, fin seule, fin avant le début, fin sans fuseau | Validation refusée | Réussi | 1 ms |

## Tests d'intégration

### État de l'API

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TI01 | Renvoie l'état de l'API sans démarrer de serveur | `GET /api/health` | 200 `{ "status": "ok" }` | Réussi | 3 ms |

### Inscription et connexion (fonctionnalités 1 et 2)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TI02 | Inscrit un utilisateur et renvoie 201 avec un jeton et son profil | Inscription valide | 201, jeton et profil ; hash envoyé à la base | Réussi | 65 ms |
| TI03 | Refuse un corps invalide avec 400 VALIDATION_ERROR et le détail des champs | Nom, e-mail et mot de passe invalides | 400, les trois champs sont détaillés | Réussi | 4 ms |
| TI04 | Refuse un e-mail déjà utilisé avec 409 EMAIL_ALREADY_USED | La base signale un doublon d'e-mail | 409 `EMAIL_ALREADY_USED` | Réussi | 55 ms |
| TI05 | Refuse un nom d'utilisateur déjà pris avec 409 USERNAME_ALREADY_USED | La base signale un doublon de nom | 409 `USERNAME_ALREADY_USED` | Réussi | 54 ms |
| TI06 | Connecte un utilisateur avec le bon mot de passe grâce à un vrai hash bcrypt | Bon mot de passe, vrai hash bcrypt | 200 et jeton valide | Réussi | 123 ms |
| TI07 | Refuse des identifiants erronés avec 401 INVALID_CREDENTIALS | Mauvais mot de passe, vrai hash bcrypt | 401 `INVALID_CREDENTIALS` | Réussi | 114 ms |
| TI08 | Le jeton obtenu à l'inscription permet d'accéder aux routes authentifiées | Inscription puis `GET /api/bookings/me` avec le jeton obtenu | 200 et liste vide | Réussi | 67 ms |
| TI09 | Refuse un corps JSON malformé avec une erreur de requête propre | Corps JSON mal formé | 400 `INVALID_REQUEST` | Réussi | 5 ms |
| TI10 | Inscrit un utilisateur : la ligne est persistée avec un hash bcrypt | Inscription valide | 201, e-mail en minuscules et hash bcrypt en base | Réussi | 223 ms |
| TI11 | Refuse un e-mail déjà utilisé, même avec une casse différente | Deux inscriptions avec le même e-mail, casse différente | 409 `EMAIL_ALREADY_USED` | Réussi | 199 ms |
| TI12 | Refuse un nom d'utilisateur déjà pris | Deux inscriptions avec le même nom | 409 `USERNAME_ALREADY_USED` | Réussi | 233 ms |
| TI13 | Connecte un utilisateur inscrit, avec un e-mail saisi dans une casse différente | Connexion avec l'e-mail en majuscules | 200 et profil correct | Réussi | 219 ms |
| TI14 | Refuse une connexion avec un mot de passe erroné | Mauvais mot de passe | 401 `INVALID_CREDENTIALS` | Réussi | 186 ms |
| TI15 | Refuse une connexion pour un e-mail jamais inscrit avec la même erreur générique | E-mail jamais inscrit | 401 `INVALID_CREDENTIALS` | Réussi | 104 ms |
| TI16 | Le jeton d'inscription identifie l'utilisateur persisté sur une route authentifiée | Inscription puis `GET /api/bookings/me` | 200, le jeton porte l'identifiant créé | Réussi | 117 ms |
| TI17 | Le jeton d'inscription est indépendant du secret de test : il est signé avec le secret de l'application | Dernier caractère du jeton modifié | 401 | Réussi | 102 ms |

### Accès depuis l'interface (CORS)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TI18 | Accepte la requête préliminaire du navigateur sur une route authentifiée | Requête `OPTIONS` du navigateur avant une annulation, sans jeton | 204, origine, méthode et en-têtes autorisés | Réussi | 4 ms |
| TI19 | Laisse l'interface lire les réponses d'erreur | Liste des salles sans jeton, depuis l'interface | 401 avec l'origine de l'interface autorisée | Réussi | 4 ms |

### Réservation (fonctionnalité 4)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TI30 | Crée une réservation pour l'utilisateur connecté et la renvoie | Créneau futur, salle libre | 201, réservation enregistrée pour l'utilisateur du jeton | Réussi | 82 ms |
| TI31 | Refuse en 409 une réservation qui chevauche une réservation existante | 10h-12h réservé, demande 11h-13h | 409, une seule réservation en base | Réussi | 76 ms |
| TI32 | Accepte un créneau adjacent qui commence exactement à la fin du précédent | 10h-11h réservé, demande 11h-12h | 201, deux réservations en base | Réussi | 43 ms |
| TI33 | Refuse un créneau qui englobe entièrement une réservation existante | 11h-12h réservé, demande 10h-13h | 409 | Réussi | 43 ms |
| TI34 | Accepte le même créneau dans une autre salle | Même créneau, autre salle | 201 | Réussi | 46 ms |
| TI35 | Libère le créneau d'une réservation annulée | Même créneau après annulation | 201 | Réussi | 42 ms |
| TI36 | Renvoie 404 pour une salle inexistante | Identifiant de salle inconnu | 404, rien en base | Réussi | 55 ms |
| TI37 | Refuse un créneau passé sans l'enregistrer | Créneau passé | 400 `SLOT_IN_PAST`, rien en base | Réussi | 45 ms |
| TI38 | Indique la disponibilité avant et après une réservation | Disponibilité avant puis après réservation | `true` puis `false` | Réussi | 50 ms |
| TI39 | N'accepte qu'une seule de 10 demandes simultanées sur le même créneau | 10 utilisateurs, même salle et même créneau | Une réponse 201, neuf 409, une seule réservation en base | Réussi | 237 ms |

### Historique et annulation (fonctionnalité 5)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TI40 | Renvoie une liste vide à un utilisateur sans réservation | Utilisateur sans réservation | 200 et liste vide | Réussi | 80 ms |
| TI41 | Liste les réservations passées et à venir avec salle, créneau et statut, les plus récentes d'abord | Une réservation passée et une future | Les deux, la future d'abord, avec salle, créneau et statut | Réussi | 83 ms |
| TI42 | Annule une réservation à venir, la garde dans l'historique et libère le créneau | Annulation d'une réservation future | 200, gardée dans l'historique, créneau réservable par un autre | Réussi | 66 ms |
| TI43 | Refuse en 409 d'annuler deux fois la même réservation | Deux annulations successives | 409 `BOOKING_ALREADY_CANCELLED` | Réussi | 64 ms |
| TI44 | Refuse en 409 d'annuler une réservation passée | Annulation d'une réservation passée | 409 `BOOKING_ALREADY_STARTED` | Réussi | 46 ms |
| TI45 | Renvoie 404 pour l'annulation d'une réservation inexistante | Identifiant de réservation inconnu | 404 `BOOKING_NOT_FOUND` | Réussi | 55 ms |
| TI46 | Ne laisse réussir qu'une seule de 5 annulations simultanées de la même réservation | 5 annulations simultanées | Une réponse 200, quatre 409 | Réussi | 226 ms |

### Salles (fonctionnalité 3)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TI60 | Liste les salles sans filtre | `GET /api/rooms` sans filtre | 200 et liste des salles | Réussi | 24 ms |
| TI61 | Transmet les filtres capacité et équipement en paramètres de requête SQL | Capacité 12 et vidéoprojecteur | Valeurs transmises en paramètres SQL | Réussi | 4 ms |
| TI62 | Refuse un filtre invalide avec 400 VALIDATION_ERROR | Capacité `-3` | 400 `VALIDATION_ERROR` | Réussi | 4 ms |
| TI63 | Renvoie un instant figé cohérent : l'horloge de test est bien injectée | Lecture de l'horloge de test | 1er janvier 2030, 00:00 UTC | Réussi | 0 ms |
| TI64 | Ajoute les salles de départ sans doublon ni modification des salles existantes | Ajout des salles de départ deux fois, une salle modifiée entre les deux | Liste identique avant et après le second ajout | Réussi | 51 ms |
| TI65 | Ne renvoie que les salles qui respectent la capacité et l'équipement demandés | Capacité 12 et vidéoprojecteur, sur trois salles en base | Seule la salle qui respecte les deux filtres | Réussi | 30 ms |
| TI66 | Refuse un créneau passé avec 400 SLOT_IN_PAST sans interroger la base | Liste des salles avec un créneau passé | 400 `SLOT_IN_PAST`, base non appelée | Réussi | 5 ms |
| TI67 | Marque occupée une salle dont une réservation active chevauche le créneau | Quatre salles : réservation qui chevauche, annulée, créneaux adjacents, libre | Seule la première est occupée | Réussi | 39 ms |
| TI68 | Combine le créneau avec les filtres de capacité et d'équipement | Créneau, capacité 12 et tableau blanc | Seule la salle Grace Hopper, disponible | Réussi | 34 ms |

## Tests de sécurité

### Inscription et connexion (fonctionnalités 1 et 2)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TS01 | Ne renvoie jamais le hash du mot de passe dans les réponses d'inscription et de connexion | Inscription puis connexion | Hash absent des réponses | Réussi | 217 ms |
| TS02 | Répond de façon identique pour un e-mail inconnu et un mot de passe erroné | E-mail inconnu, puis mauvais mot de passe | Même statut et même erreur | Réussi | 189 ms |
| TS03 | Stocke un hash bcrypt et jamais le mot de passe en clair | Inscription valide | Hash bcrypt transmis à la base, jamais le mot de passe | Réussi | 237 ms |
| TS04 | Refuse côté serveur un mot de passe trop court, même sans validation client | Mot de passe de 6 caractères envoyé directement à l'API | 400 `VALIDATION_ERROR` | Réussi | 4 ms |
| TS05 | Produit un jeton HS256 dont le sujet est l'identifiant renvoyé | Connexion réussie | Jeton vérifiable, sujet = identifiant de l'utilisateur | Réussi | 134 ms |
| TS06 | Refuse un jeton falsifié (sujet modifié) sur une route authentifiée | Signature du jeton remplacée | 401 `UNAUTHENTICATED` | Réussi | 6 ms |
| TS07 | Neutralise une tentative d'injection SQL dans l'e-mail sans erreur 500 | E-mail `' OR '1'='1' --@example.com` | 400, base non appelée | Réussi | 5 ms |
| TS08 | Refuse un corps de plus de 10 ko | Inscription de plus de 10 ko | 413 (le test accepte aussi 400) | Réussi | 4 ms |
| TS09 | Hache avec un coût bcrypt d'au moins 10 | Hachage d'un mot de passe | Coût bcrypt ≥ 10 | Réussi | 60 ms |

### Accès depuis un autre site (CORS)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TS10 | N'autorise jamais l'origine d'un site inconnu | Requête depuis un autre site | Seule l'origine de l'interface est autorisée | Réussi | 4 ms |

### Réservation et historique (fonctionnalités 4 et 5)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TS30 | Refuse une réservation sans en-tête Authorization avant d'atteindre la base | Réservation sans jeton | 401, base non appelée | Réussi | 8 ms |
| TS31 | Refuse un schéma d'autorisation autre que Bearer | En-tête `Basic` | 401 | Réussi | 4 ms |
| TS32 | Refuse un jeton signé avec un autre secret | Jeton signé avec un autre secret | 401 | Réussi | 4 ms |
| TS33 | Refuse un jeton non signé utilisant l'algorithme "none" | Jeton non signé (`alg: none`) | 401 | Réussi | 3 ms |
| TS34 | Refuse un jeton expiré | Jeton expiré depuis une minute | 401 | Réussi | 3 ms |
| TS35 | Refuse un jeton bien signé dont le sujet n'est pas un identifiant utilisateur | Sujet du jeton `admin' OR '1'='1` | 401 | Réussi | 4 ms |
| TS36 | Refuse un userId dans le corps pour que personne ne réserve à la place d'un autre | Champ `userId` d'un autre utilisateur | 400, base non appelée | Réussi | 5 ms |
| TS37 | Refuse une tentative d'injection SQL dans roomId avant d'atteindre la base | `roomId` contenant `DROP TABLE` | 400, base non appelée | Réussi | 4 ms |
| TS38 | Refuse un corps de requête de plus de 10 ko | Corps de plus de 10 ko | 413 | Réussi | 3 ms |
| TS39 | Masque les erreurs internes de la base derrière une réponse 500 générique | Panne simulée de la base | 500 avec un message générique | Réussi | 3 ms |
| TS40 | Exige une authentification pour vérifier la disponibilité d'une salle | Disponibilité sans jeton | 401 | Réussi | 3 ms |
| TS41 | Exige une authentification pour lister ses réservations | Historique sans jeton | 401, base non appelée | Réussi | 8 ms |
| TS42 | Exige une authentification pour annuler une réservation | Annulation sans jeton | 401, base non appelée | Réussi | 3 ms |
| TS43 | Refuse un identifiant de réservation non UUID avant d'atteindre la base | Identifiant de réservation `1 OR 1=1` | 400, base non appelée | Réussi | 3 ms |
| TS44 | Empêche d'annuler la réservation d'un autre utilisateur sans révéler son existence | Bob tente d'annuler la réservation d'Alice | 404, réservation intacte en base | Réussi | 76 ms |
| TS45 | Ne liste jamais les réservations d'un autre utilisateur | Bob consulte son historique après une réservation d'Alice | Liste vide | Réussi | 43 ms |

### Salles (fonctionnalité 3)

| Cas | Ce que le test vérifie | Données ou action | Résultat attendu | Résultat | Durée |
|---|---|---|---|---|---|
| TS60 | Exige une authentification pour lister les salles | Liste des salles sans jeton | 401 | Réussi | 5 ms |
| TS62 | Indique qu'une salle est occupée sans révéler qui l'a réservée ni quand | Salle réservée par Alice, vue par un autre utilisateur | `available: false`, sans nom ni horaire | Réussi | 44 ms |
| TS61 | Refuse un jeton invalide sur la liste des salles | Liste des salles avec un faux jeton | 401 | Réussi | 3 ms |

## Tests de performance

Le p95 est le temps sous lequel passent 95 % des requêtes. L'API, la base et k6 tournent sur la même machine, sans latence réseau.

### Temps de réponse par route (TP01 à TP12)

Charge légère : 3 à 5 utilisateurs simultanés, jusqu'à 20 pour TP12. Toutes les réponses reçues sont celles attendues. Dans les exports, k6 compte comme « failed » les refus 400 et 401 que TP02, TP04 et TP07 provoquent volontairement. Les seuils de connexion et d'inscription sont plus larges, car le hachage bcrypt est volontairement lent.

| Cas | Scénario | p95 mesuré | Seuil | Résultat |
|---|---|---|---|---|
| TP01 | Connexion valide | 94,24 ms | 1000 ms | Réussi |
| TP02 | Connexion avec un mauvais mot de passe | 67,99 ms | 1000 ms | Réussi |
| TP03 | Inscription puis connexion | 68,7 ms | 1000 ms | Réussi |
| TP04 | Inscription invalide, refusée avant le hachage | 1,51 ms | 150 ms | Réussi |
| TP05 | Liste des salles | 3,76 ms | 200 ms | Réussi |
| TP06 | Liste filtrée par capacité et équipement | 3,41 ms | 200 ms | Réussi |
| TP07 | Liste sans jeton, refusée | 1,46 ms | 150 ms | Réussi |
| TP08 | Disponibilité d'un créneau | 5,21 ms | 250 ms | Réussi |
| TP09 | Création d'une réservation | 15,08 ms | 400 ms | Réussi |
| TP10 | Historique de l'utilisateur | 5,85 ms | 250 ms | Réussi |
| TP11 | Annulation | 7,56 ms | 300 ms | Réussi |
| TP12 | Montée en charge de 0 à 20 utilisateurs | 3,57 ms | 800 ms | Réussi |

### Charge et concurrence (TP30 à TP40)

Chaque cas exige aussi 100 % de réponses attendues et aucune requête abandonnée.

| Cas | Scénario | Requêtes | p95 mesuré | Seuil | Résultat |
|---|---|---|---|---|---|
| TP30 | Référence : GET /api/health à 200 requêtes/s | 3001 | 2,2 ms | 100 ms | Réussi |
| TP31 | Vérification de disponibilité à 100 requêtes/s | 1501 | 4,1 ms | 200 ms | Réussi |
| TP32 | Historique court (5 réservations) à 100 requêtes/s | 1498 | 18,9 ms | 200 ms | Réussi |
| TP33 | Historique long (1 000 réservations) à 20 requêtes/s | 301 | 151,1 ms | 500 ms | Réussi |
| TP34 | Réservations réparties sur 20 salles à 50 requêtes/s | 751 | 6,0 ms | 300 ms | Réussi |
| TP35 | Réservations dans une seule salle à 50 requêtes/s | 751 | 5,6 ms | 500 ms | Réussi |
| TP36 | 50 utilisateurs en concurrence sur les 20 mêmes créneaux | 1000 | 108,0 ms | 1000 ms | Réussi |
| TP37 | 500 annulations par 10 utilisateurs simultanés | 500 | 18,1 ms | 300 ms | Réussi |
| TP38 | Charge mixte jusqu'à 50 utilisateurs | 20571 | 83,6 ms | 500 ms | Réussi |
| TP39 | Pic de charge de 5 à 100 utilisateurs en 2 s | 18963 | 116,2 ms | 1000 ms | Réussi |
| TP40 | Liste des 22 salles avec leur disponibilité à 100 requêtes/s | 1500 | 4,5 ms | 200 ms | Réussi |

## Tests manuels de l'interface

Exécutés le 15 décembre 2026 dans le navigateur intégré de Claude, avec un compte fictif et la base de développement locale. M05, M07 et M09 ont été exécutés sur la version qui affiche la disponibilité, les autres sur la version précédente.

| Cas | Résultat attendu | Résultat obtenu | Statut | Capture |
|---|---|---|---|---|
| M01 | Compte créé, liste des salles affichée | Compte créé, les cinq salles de départ s'affichent | Réussi | [M01](captures/M01-inscription.jpg) |
| M02 | Refus clair d'un e-mail déjà utilisé | « Un compte existe déjà avec cette adresse e-mail. » | Réussi | [M02](captures/M02-email-deja-utilise.jpg) |
| M03 | Refus clair d'un mauvais mot de passe | « E-mail ou mot de passe incorrect. » | Réussi | [M03](captures/M03-connexion-refusee.jpg) |
| M04 | Session gardée après rechargement, puis déconnexion | Session gardée, puis retour à la page de connexion et jeton supprimé | Réussi | [M04](captures/M04-deconnexion.jpg) |
| M05 | Seules les salles correspondantes s'affichent | 3 salles pour une capacité de 12, puis 1 en ajoutant « tableau blanc » | Réussi | [M05](captures/M05-filtres.jpg) |
| M06 | Confirmation affichée, réservation dans l'historique | « Réservation confirmée ! », réservation « À venir » dans l'historique | Réussi | [M06](captures/M06-reservation-confirmee.jpg) |
| M07 | Refus d'un créneau déjà pris | « Cette salle est déjà réservée sur tout ou partie de ce créneau. » | Réussi | [M07](captures/M07-creneau-pris.jpg) |
| M08 | Statut « Annulée », créneau de nouveau libre | Statut « Annulée », le même créneau est de nouveau proposé | Réussi | [M08](captures/M08-annulation.jpg) |
| M09 | Chaque salle indique si elle est libre sur le créneau choisi | Après une réservation de 14h à 16h : « Occupée » de 15h à 16h, « Disponible » de 16h à 17h. Créneau passé refusé avec un message | Réussi | [M09](captures/M09-disponibilite.jpg) |

## Anomalies

| N° | Trouvée par | Anomalie | Gravité | État |
|---|---|---|---|---|
| A1 | TU33 | Une date sans fuseau faisait planter la validation au lieu d'être refusée | Moyenne | Corrigée |
| A2 | TI39 | Réservations simultanées : interblocage dans PostgreSQL et erreur 500 au lieu de 409. Aucun doublon créé | Majeure | Corrigée |
| A3 | TP36 | Chaque réservation refusée fermait une connexion à la base : p95 de 3 347 ms pour un seuil de 1 000 ms | Majeure | Corrigée |
| A4 | Préparation des tests manuels | Aucune salle n'était créée à l'installation et rien ne l'expliquait : la liste restait vide | Moyenne | Corrigée : `npm run db:seed`, vérifiée par TI64 et M01 |
| A5 | Vérification dans le navigateur | L'interface (port 5173) ne pouvait pas appeler l'API (port 3000) : le navigateur bloquait les requêtes, faute de CORS. L'interface affichait « Impossible de joindre le serveur » | Bloquante | Corrigée : origine de l'interface autorisée, vérifiée par TI18, TI19 et M01 à M08 |
| A6 | TP04 | Chaque hachage de mot de passe bloquait tout le serveur environ 100 ms : les autres requêtes attendaient. p95 de 152 à 203 ms sur cinq mesures, pour un seuil de 150 ms | Moyenne | Corrigée : `bcryptjs` remplacée par `bcrypt`, qui calcule en parallèle. p95 de 1,4 à 1,5 ms sur trois mesures |
