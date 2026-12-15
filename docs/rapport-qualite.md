# Rapport de synthèse qualité MoyenBooking

## 1. Conclusion

L'application est conforme au sujet, à deux écarts près décrits en partie 4. Au 15 décembre 2026, les **143 cas automatisés et les 8 tests manuels réussissent**, et les cinq anomalies trouvées pendant le projet sont corrigées.

| Type | Outils | Cas | Réussis |
|---|---|---|---|
| Unitaire | Jest | 51 | 51 |
| Intégration | Jest, Supertest, PostgreSQL | 42 | 42 |
| Sécurité | Jest, Supertest | 28 | 28 |
| Performance | k6 | 22 | 22 |
| **Total automatisé** | | **143** | **143** |
| Interface (manuel) | Navigateur | 8 | 8 |

Le sujet demande au moins 10 cas par type. Le détail des cas, les exports et les captures d'écran sont dans la [fiche de tests](fiche-de-tests.md), la méthode dans le [plan de test](plan-de-test.md).

## 2. Ce que les tests ont vérifié

- **Fonctionnalités :** l'inscription, la connexion, la liste des salles, la réservation et l'historique sont testés côté API, puis à la main dans le navigateur.
- **Réservations :** deux réservations actives ne peuvent pas se chevaucher dans une même salle. La règle est appliquée par PostgreSQL lui-même. Sur 10 demandes simultanées pour le même créneau, une seule est acceptée (TI39).
- **Sécurité :** les mots de passe sont hachés avec bcrypt, les jetons falsifiés ou expirés sont refusés et les tentatives d'injection SQL testées sont rejetées. Un utilisateur ne peut ni voir ni annuler les réservations d'un autre.
- **Performance :** tous les seuils sont respectés. Le p95, temps sous lequel passent 95 % des requêtes, va de 1,1 ms à 87 ms hors connexion et inscription. Ces deux routes montent à 283 ms, car le hachage des mots de passe est volontairement lent.

## 3. Anomalies trouvées et corrigées

| N° | Anomalie | Gravité | Correction |
|---|---|---|---|
| A1 | Une date sans fuseau horaire faisait planter la validation | Moyenne | La date est refusée proprement |
| A2 | Des réservations simultanées provoquaient une erreur 500 au lieu d'un refus 409 | Majeure | Les réservations d'une même salle passent l'une après l'autre |
| A3 | Chaque réservation refusée fermait une connexion à la base : p95 de 3 347 ms | Majeure | Le conflit est détecté sans erreur SQL : p95 de 58 ms à la dernière mesure |
| A4 | La liste des salles était vide après l'installation | Moyenne | `npm run db:seed` ajoute cinq salles |
| A5 | Le navigateur bloquait tous les appels de l'interface à l'API | Bloquante | L'API autorise l'adresse de l'interface (CORS) |

Deux enseignements :

- **Chaque type de test a son utilité.** A2 n'est apparue qu'avec des demandes simultanées sur une vraie base, et A3 qu'avec un test de charge.
- **Des tests tous réussis ne suffisent pas.** A5 rendait l'application inutilisable alors que tous les tests automatisés réussissaient : ils appelaient l'API directement, sans passer par un navigateur. Seule une vérification manuelle l'a révélée. Trois tests automatisés couvrent maintenant ce cas (TI18, TI19 et TS10).

## 4. Écarts avec le sujet

| Demande | Situation | Suite |
|---|---|---|
| Afficher la disponibilité dans la liste des salles | La disponibilité est vérifiée au moment de choisir le créneau, mais n'apparaît pas dans la liste | À corriger |
| Garder la session jusqu'à la déconnexion | La session est gardée après un rechargement, mais expire au bout d'une heure | Choix de sécurité : le serveur ne peut pas annuler un jeton volé, sa durée est donc limitée |

## 5. Limites

- **Interface :** elle n'a aucun test automatisé. Un outil comme Playwright permettrait d'automatiser les 8 tests manuels.
- **Performance :** k6, l'API et la base tournent sur la même machine. Les mesures servent à comparer des versions, pas à prévoir les temps en production.
- **Couverture du code :** son pourcentage n'est pas mesuré. La couverture est suivie par exigence dans le plan de test.

## 6. Améliorations proposées

1. Afficher la disponibilité dans la liste des salles.
2. Automatiser les tests de l'interface.
3. Lancer les tests automatiquement à chaque pull request.
