# Résultats des tests de performance

Fichier généré par `npm run test:perf` : ne pas le modifier à la main.

- Date : 2026-12-15T19:38:15.687Z
- Machine : Intel(R) Core(TM) Ultra 5 235U, 14 cœurs logiques, 15 Go de RAM, Windows 11 Enterprise
- Versions : Node v26.14.0, PostgreSQL 18.7, k6 v2.4.0
- Conditions : k6, l'API et PostgreSQL tournent sur la même machine, sans latence réseau.

| Cas | Scénario | Requêtes | Req/s | Médiane (ms) | p95 (ms) | Max (ms) | Résultat |
|---|---|---|---|---|---|---|---|
| TP30 | Référence : GET /api/health à 200 requêtes/s | 3001 | 200 | 1.0 | 1.5 | 10.2 | Réussi |
| TP31 | Vérification de disponibilité à 100 requêtes/s | 1501 | 100 | 3.3 | 4.4 | 112.1 | Réussi |
| TP32 | Historique court (5 réservations) à 100 requêtes/s | 1500 | 100 | 3.2 | 4.4 | 102.2 | Réussi |
| TP33 | Historique long (1 000 réservations) à 20 requêtes/s | 300 | 20 | 18.9 | 29.2 | 42.8 | Réussi |
| TP34 | Réservations réparties sur 20 salles à 50 requêtes/s | 751 | 50 | 5.4 | 7.0 | 133.2 | Réussi |
| TP35 | Réservations dans une seule salle à 50 requêtes/s | 750 | 50 | 4.8 | 6.3 | 15.3 | Réussi |
| TP36 | 50 utilisateurs en concurrence sur les 20 mêmes créneaux | 1000 | 980 | 41.1 | 102.6 | 293.0 | Réussi |
| TP37 | 500 annulations par 10 utilisateurs simultanés | 500 | 1231 | 6.7 | 12.6 | 38.0 | Réussi |
| TP38 | Charge mixte jusqu'à 50 utilisateurs | 32230 | 1289 | 33.7 | 47.5 | 125.0 | Réussi |
| TP39 | Pic de charge de 5 à 100 utilisateurs en 2 s | 25061 | 1253 | 58.3 | 101.9 | 117.8 | Réussi |

## Détail des seuils

### TP30

- OK checks rate==1
- OK http_req_duration p(95)<100
- OK dropped_iterations count==0
- OK http_req_failed rate==0

### TP31

- OK http_req_duration p(95)<200
- OK http_req_failed rate==0
- OK dropped_iterations count==0
- OK checks rate==1

### TP32

- OK http_req_failed rate==0
- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_duration p(95)<200

### TP33

- OK http_req_duration p(95)<500
- OK http_req_failed rate==0
- OK dropped_iterations count==0
- OK checks rate==1

### TP34

- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_failed rate==0
- OK http_req_duration p(95)<300

### TP35

- OK dropped_iterations count==0
- OK http_req_duration p(95)<500
- OK http_req_failed rate==0
- OK checks rate==1

### TP36

- OK checks rate==1
- OK dropped_iterations count==0
- OK reservations_creees count==20
- OK reservations_refusees count==980
- OK http_req_failed rate==0
- OK http_req_duration p(95)<1000
- OK 20 réservations en base (trouvées : 20)

### TP37

- OK http_req_duration p(95)<300
- OK http_req_failed rate==0
- OK checks rate==1
- OK dropped_iterations count==0

### TP38

- OK dropped_iterations count==0
- OK http_req_failed rate==0
- OK http_req_duration p(95)<500
- OK checks rate==1

### TP39

- OK http_req_duration p(95)<1000
- OK dropped_iterations count==0
- OK checks rate==1
- OK http_req_failed rate==0
