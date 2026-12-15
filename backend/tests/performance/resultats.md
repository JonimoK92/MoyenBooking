# Résultats des tests de performance

Fichier généré par `npm run test:perf` : ne pas le modifier à la main.

- Date : 2026-12-15T21:55:29.975Z
- Machine : Intel(R) Core(TM) Ultra 5 235U, 14 cœurs logiques, 15 Go de RAM, Windows 11 Enterprise
- Versions : Node v26.14.0, PostgreSQL 18.7, k6 v2.4.0
- Conditions : k6, l'API et PostgreSQL tournent sur la même machine, sans latence réseau.

| Cas | Scénario | Requêtes | Req/s | Médiane (ms) | p95 (ms) | Max (ms) | Résultat |
|---|---|---|---|---|---|---|---|
| TP30 | Référence : GET /api/health à 200 requêtes/s | 3001 | 200 | 0.9 | 2.2 | 18.0 | Réussi |
| TP31 | Vérification de disponibilité à 100 requêtes/s | 1501 | 100 | 3.1 | 4.1 | 152.8 | Réussi |
| TP32 | Historique court (5 réservations) à 100 requêtes/s | 1498 | 100 | 3.8 | 18.9 | 491.6 | Réussi |
| TP33 | Historique long (1 000 réservations) à 20 requêtes/s | 301 | 20 | 38.8 | 151.1 | 716.2 | Réussi |
| TP34 | Réservations réparties sur 20 salles à 50 requêtes/s | 751 | 50 | 4.7 | 6.0 | 107.0 | Réussi |
| TP35 | Réservations dans une seule salle à 50 requêtes/s | 751 | 50 | 4.7 | 5.6 | 136.4 | Réussi |
| TP36 | 50 utilisateurs en concurrence sur les 20 mêmes créneaux | 1000 | 624 | 74.3 | 108.0 | 337.2 | Réussi |
| TP37 | 500 annulations par 10 utilisateurs simultanés | 500 | 706 | 13.0 | 18.1 | 43.0 | Réussi |
| TP38 | Charge mixte jusqu'à 50 utilisateurs | 20571 | 823 | 51.3 | 83.6 | 157.9 | Réussi |
| TP39 | Pic de charge de 5 à 100 utilisateurs en 2 s | 18963 | 948 | 81.3 | 116.2 | 176.9 | Réussi |
| TP40 | Liste des 22 salles avec leur disponibilité à 100 requêtes/s | 1500 | 100 | 3.2 | 4.5 | 22.3 | Réussi |

## Détail des seuils

### TP30

- OK dropped_iterations count==0
- OK checks rate==1
- OK http_req_duration p(95)<100
- OK http_req_failed rate==0

### TP31

- OK http_req_failed rate==0
- OK dropped_iterations count==0
- OK http_req_duration p(95)<200
- OK checks rate==1

### TP32

- OK dropped_iterations count==0
- OK http_req_failed rate==0
- OK http_req_duration p(95)<200
- OK checks rate==1

### TP33

- OK http_req_failed rate==0
- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_duration p(95)<500

### TP34

- OK http_req_failed rate==0
- OK dropped_iterations count==0
- OK http_req_duration p(95)<300
- OK checks rate==1

### TP35

- OK http_req_failed rate==0
- OK dropped_iterations count==0
- OK http_req_duration p(95)<500
- OK checks rate==1

### TP36

- OK reservations_creees count==20
- OK http_req_duration p(95)<1000
- OK dropped_iterations count==0
- OK checks rate==1
- OK http_req_failed rate==0
- OK reservations_refusees count==980
- OK 20 réservations en base (trouvées : 20)

### TP37

- OK http_req_failed rate==0
- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_duration p(95)<300

### TP38

- OK http_req_duration p(95)<500
- OK checks rate==1
- OK http_req_failed rate==0
- OK dropped_iterations count==0

### TP39

- OK http_req_duration p(95)<1000
- OK checks rate==1
- OK http_req_failed rate==0
- OK dropped_iterations count==0

### TP40

- OK checks rate==1
- OK http_req_duration p(95)<200
- OK dropped_iterations count==0
- OK http_req_failed rate==0
