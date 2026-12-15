# Rapport de synthèse qualité — EasyBooking (MoyenBooking)

## 1. Vue d'ensemble

L'application EasyBooking (réservation de salles) est couverte par **125 cas de test automatisés**, répartis en quatre familles : 48 tests unitaires, 38 tests d'intégration, 27 tests de sécurité et 12 tests de performance. Une campagne complémentaire automatisée (`npm run test:perf`, dix cas TP30-TP39) existe par ailleurs dans [`backend/tests/performance/`](../backend/tests/performance). Au terme de la campagne du 15 décembre 2026, **les 125 cas passent** (détail et preuves dans la [fiche de tests](fiche-de-tests.md), exécutions brutes dans [`docs/exports/`](exports/)).

| Famille | Outils | Cas | Résultat |
|---|---|---|---|
| Unitaires | Jest, mocks | 48 | 100 % |
| Intégration | Supertest ; PostgreSQL réel pour la base | 38 | 100 % |
| Sécurité | Supertest, jetons manipulés | 27 | 100 % |
| Performance | k6 v2.4.0 | 12 | 100 % |

## 2. Ce que les tests garantissent

- **Fonctionnel** : les cinq fonctionnalités (inscription, connexion, salles, réservation, historique/annulation) sont validées couche par couche, puis de bout en bout sur une vraie base PostgreSQL. Les règles métier sensibles — créneaux semi-ouverts `[début, fin)`, refus des créneaux passés, calcul des statuts — sont testées aux frontières.
- **Intégrité des données** : le non-chevauchement est garanti par une contrainte `EXCLUDE USING gist` dans PostgreSQL lui-même, pas seulement par le code applicatif ; les tests vérifient le refus des chevauchements, l'acceptation des créneaux adjacents, la libération après annulation et le comportement sous requêtes simultanées.
- **Sécurité** : mots de passe uniquement hachés (bcrypt, coût ≥ 10), jetons JWT HS256 stricts (algorithme imposé, expiration, sujet vérifié), erreur de connexion uniforme anti-énumération, isolation entre utilisateurs sans révélation d'existence, refus des injections SQL, masquage des erreurs internes, limites de taille des corps.
- **Performance** : latences mesurées par route sous charge réaliste (p95 de 1 ms à 195 ms selon les cas, tous les seuils respectés) et montée en charge progressive jusqu'à 20 utilisateurs virtuels sans aucun échec.

## 3. Anomalie marquante et enseignement

La campagne a détecté une anomalie que les tests unitaires ne pouvaient pas voir : lors de créations simultanées sur le même créneau (TI39), les requêtes perdantes recevaient **500 au lieu de 409**. La cause était un interblocage PostgreSQL dans l'index de la contrainte d'exclusion : deux transactions s'attendaient mutuellement et étaient annulées, et l'erreur SQLSTATE 40P01 remontait non traduite.

Le correctif retenu verrouille la ligne de la salle (`FOR NO KEY UPDATE`) dans la requête d'insertion — les réservations d'une même salle passent l'une après l'autre, donc aucun interblocage n'est plus possible — et utilise `ON CONFLICT ON CONSTRAINT bookings_no_overlap DO NOTHING`, qui traduit le conflit en 409 sans lever d'exception (chaque exception ferme la connexion du pool PostgreSQL, ce qui coûtait cher mesuré : p95 de 3 347 ms à environ 100-220 ms sur le cas TP36 de la campagne complémentaire). Le tout a été validé par réexécution complète : TI39 passe désormais en 0,3 s. C'est l'illustration directe de l'intérêt des tests de concurrence : la contrainte en base empêchait toute donnée corrompue, mais l'expérience de l'utilisateur restait dégradée.

## 4. Limites connues

- **Frontend non automatisé** : l'interface React n'a pas de tests automatisés (ni unitaires composants, ni E2E type Playwright). Elle a été vérifiée manuellement ; une campagne Playwright couvrant les cinq parcours utilisateur serait le prolongement naturel.
- **Performance mono-instance** : les campagnes k6 visent une instance locale du serveur. Elles mesurent la latence applicative et la robustesse, pas une architecture déployée (pas de réplication, pas de répartiteur de charge).
- **Seuils de performance** : les seuils d'authentification (p95 < 1000 ms) intègrent volontairement le coût CPU de bcrypt, qui domine la latence de ces routes ; ils seraient à recalibrer sur du matériel de production.
- **Couverture en pourcentage** : elle n'est pas extraite automatiquement (outil de coverage non branché sur Jest dans ce projet) ; la couverture s'apprécie ici par la liste explicite des cas du plan de test.

## 5. Conclusion

Le socle de tests couvre les quatre familles demandées avec au minimum dix cas par famille (48 / 38 / 27 / 12), exécutables en deux commandes (`npm test`, `npm run test:db`) plus les scénarios k6 documentés dans le README. La chaîne est reproductible : environnement décrit dans le plan de test, cas identifiés par des identifiants stables, exécutions brutes conservées, anomalies tracées avec leur correctif.
