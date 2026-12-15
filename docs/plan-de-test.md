# Plan de test MoyenBooking

MoyenBooking est une application web de réservation de salles. Ce document décrit ce que nous testons, comment et dans quelles conditions. Les cas détaillés et leurs résultats sont dans la [fiche de tests](fiche-de-tests.md).

## Objectifs

1. Vérifier que les cinq fonctionnalités du sujet donnent le résultat attendu, y compris en cas d'erreur.
2. Garantir qu'une salle n'est jamais réservée deux fois sur le même créneau, même avec des demandes simultanées.
3. Vérifier qu'un utilisateur ne peut ni voir ni modifier les réservations d'un autre.
4. Mesurer les temps de réponse de l'API sous charge.

## Périmètre

| Fonctionnalité | API | Interface |
|---|---|---|
| 1. Inscription | Tests automatisés | Tests manuels |
| 2. Connexion et session | Tests automatisés | Tests manuels |
| 3. Liste et filtres des salles | Tests automatisés | Tests manuels |
| 4. Réservation d'une salle | Tests automatisés | Tests manuels |
| 5. Historique et annulation | Tests automatisés | Tests manuels |

Hors périmètre : compatibilité entre navigateurs, accessibilité, déploiement et charge répartie sur plusieurs machines.

## Types de tests

Le sujet demande au moins 10 cas par type.

| Type | Préfixe | Nombre | Ce qui est testé | Outils |
|---|---|---|---|---|
| Unitaire | TU | 53 | Validation, règles métier et configuration, sans réseau ni base | Jest |
| Intégration | TI | 45 | Routes HTTP : 16 cas sans base, 29 sur une vraie base PostgreSQL | Jest, Supertest |
| Sécurité | TS | 29 | Authentification, jetons, injections, données privées, propriété des réservations | Jest, Supertest |
| Performance | TP | 23 | Temps de réponse par route (TP01 à TP12), charge et concurrence (TP30 à TP40) | k6 |

Soit 150 cas automatisés. Pour les types TU, TI et TS, les numéros indiquent la fonctionnalité : 01 à 29 pour les fonctionnalités 1 et 2, 30 à 59 pour les fonctionnalités 4 et 5, 60 et plus pour la fonctionnalité 3. Font exception TU01 à TU04 (configuration de la base), TI01 (état de l'API), et TU23 à TU25, TI18, TI19 et TS10 (accès depuis l'interface).

## Risques et priorités

| Risque | Priorité | Cas associés |
|---|---|---|
| Double réservation d'un créneau | Haute | TI31 à TI35, TI39, TP36 |
| Accès aux réservations d'un autre utilisateur | Haute | TU35, TU49, TU50, TS36, TS44, TS45, TS62 |
| Connexion contournée ou jeton falsifié | Haute | TU43, TI17, TS05, TS06, TS30 à TS35, TS40 à TS42, TS60, TS61 |
| Fuite du mot de passe ou de son hash | Haute | TU14, TU15, TI10, TS01, TS03, TS09 |
| Injection SQL | Haute | TS07, TS35, TS37, TS43, TI61 |
| Tests lancés par erreur sur la base de développement | Haute | TU01 à TU04 |
| Découverte des comptes existants par le message de connexion | Moyenne | TU21, TU22, TS02 |
| Erreur interne ou requête anormale mal gérée | Moyenne | TI09, TS08, TS38, TS39 |
| Interface bloquée par le navigateur, ou API lisible par un autre site | Haute | TU23 à TU25, TI18, TI19, TS10 |
| Ralentissement sous charge | Moyenne | TP01 à TP12, TP30 à TP40 |

L'API n'utilise pas de cookie : le jeton est envoyé dans l'en-tête `Authorization`. Un autre site ne peut donc pas déclencher une requête authentifiée à l'insu de l'utilisateur, et aucun test CSRF n'est prévu.

## Couverture des exigences

| Exigence du sujet | Cas automatisés | Reste à couvrir |
|---|---|---|
| **1.** Validation du nom, de l'e-mail et du mot de passe | TU05 à TU11, TI03, TS04 | Affichage des erreurs (manuel) |
| **1.** Création du compte, refus d'un e-mail existant | TU14 à TU17, TI02, TI04, TI05, TI10 à TI12 | Messages affichés (manuel) |
| **2.** Connexion et message d'erreur | TU12, TU13, TU18 à TU22, TI06, TI07, TI13 à TI15 | Message affiché (manuel) |
| **2.** Session gardée jusqu'à la déconnexion | TU42, TI08, TI16, TS34 | Écart : le jeton expire après 1 h. Rechargement et déconnexion (manuel) |
| **3.** Nom, capacité et disponibilité des salles | TI60, TI64, TU63, TU64, TI66 à TI68, TS62 | Affichage (manuel) |
| **3.** Filtres | TU60 à TU62, TI61, TI62, TI65 | Saisie à l'écran (manuel) |
| **4.** Choix du créneau et disponibilité | TU30 à TU34, TU37, TU40, TU41, TI37, TI38 | Parcours à l'écran (manuel) |
| **4.** Enregistrement et confirmation | TU36, TU38, TU39, TI30 à TI36, TI39 | Message de confirmation (manuel) |
| **5.** Historique passé et à venir | TU44 à TU48, TI40, TI41, TS45 | Affichage (manuel) |
| **5.** Annulation | TU49 à TU52, TI42 à TI46, TS44 | Bouton et message (manuel) |

## Environnement

| Élément | Version ou valeur |
|---|---|
| Machine | Intel Core Ultra 5 235U, 14 cœurs logiques, 15 Go de RAM, Windows 11 Enterprise |
| Node.js | 26.14.0 |
| PostgreSQL | 18.7 |
| k6 | 2.4.0 |
| Base de test | Séparée de la base de développement, nom terminé par `_test` |

Avant d'effacer quoi que ce soit, les tests vérifient que la base est bien une base de test. Les comptes, salles et réservations sont fictifs et recréés par les tests. Pour les tests de réservation, l'horloge de l'API est fixée au 1er janvier 2030, afin que « passé » et « à venir » ne dépendent pas du jour d'exécution.

## Exécution

L'installation et les variables d'environnement sont décrites dans le [README](../README.md). Dans le dossier `backend` :

| Commande | Contenu |
|---|---|
| `npm run typecheck` | Vérification des types |
| `npm test` | Tests unitaires, sécurité et intégration sans base |
| `npm run test:db` | Tests d'intégration et de sécurité sur la base de test |
| `npm run test:perf` | Performance TP30 à TP40, environ 5 minutes |
| `k6 run perfs/<fichier>.perf.js` | Performance TP01 à TP12, sur une API démarrée avec la base de test (étapes dans le README) |

## Critères

**Pour commencer :** dépendances installées, schéma appliqué à la base de test et vérification des types sans erreur.

**Pour accepter la version :**

- tous les cas automatisés réussissent ;
- chaque scénario de performance respecte son seuil, avec au moins 99 % de réponses attendues pour TP01 à TP12 et 100 % pour TP30 à TP40 ;
- les tests manuels de l'interface sont exécutés ;
- aucune anomalie bloquante ou majeure n'est ouverte.

**Pour suspendre les tests :** la base de test est inaccessible, ou une anomalie empêche d'aller plus loin.

**État au 15 décembre 2026 :** le deuxième critère n'est pas rempli : TP04 dépasse son seuil (anomalie A6, gravité moyenne, ouverte). Les trois autres le sont. Les anomalies A1 à A5 sont corrigées.

## Tests manuels de l'interface

Ces cas sont à exécuter après `npm run db:seed`. Les résultats et les captures d'écran sont dans la [fiche de tests](fiche-de-tests.md#tests-manuels-de-linterface).

| Cas | Action | Résultat attendu |
|---|---|---|
| M01 | S'inscrire avec des données valides | Compte créé, liste des salles affichée |
| M02 | S'inscrire avec un e-mail déjà utilisé | Message d'erreur clair |
| M03 | Se connecter avec un mauvais mot de passe | « E-mail ou mot de passe incorrect. » |
| M04 | Se connecter, recharger la page, puis se déconnecter | Session conservée après rechargement, retour à la connexion ensuite |
| M05 | Filtrer les salles par capacité puis par équipement | Seules les salles correspondantes sont affichées |
| M06 | Vérifier un créneau libre puis confirmer | Message de confirmation, réservation visible dans l'historique |
| M07 | Vérifier un créneau déjà pris | Message indiquant que la salle est déjà réservée |
| M08 | Annuler une réservation à venir | Statut « Annulée », créneau de nouveau libre |
| M09 | Choisir un créneau dans la liste des salles, avec une salle déjà réservée | « Occupée » pour cette salle, « Disponible » pour les autres, créneau repris dans la page de réservation |

## Gestion des anomalies

Chaque anomalie reçoit un numéro, une gravité et un état dans la [fiche de tests](fiche-de-tests.md#anomalies). Après une correction, on relance le cas concerné puis toute la suite.

| Gravité | Définition |
|---|---|
| Bloquante | Une fonctionnalité principale est inutilisable |
| Majeure | Résultat faux ou seuil dépassé sur une fonctionnalité principale |
| Moyenne | Gêne réelle, mais contournable |

## Limites connues

- L'interface n'a aucun test automatisé.
- TP01 à TP12 utilisent une charge légère : seuls TP36, TP38 et TP39 vont jusqu'à 50 ou 100 utilisateurs.
- Les mesures sont faites sur une seule machine, sans latence réseau : elles servent à comparer des versions, pas à prévoir les temps en production.
- TS03 vérifie le hash transmis à la base, pas la réponse HTTP : la base simulée ne renvoie aucun utilisateur, ce qui affiche une erreur dans l'export. TI10 vérifie le parcours complet sur une vraie base.

## Répartition

| Responsable | Fonctionnalités |
|---|---|
| Jonathan | 1 et 2 |
| Calliclès | 4 et 5 |
| Ensemble | 3 |
