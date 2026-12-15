# Résultats des tests de performance

Fichier généré par `npm run test:perf` : ne pas le modifier à la main.

- Date : 2026-12-15T20:32:32.044Z
- Machine : Intel(R) Core(TM) Ultra 5 235U, 14 cœurs logiques, 15 Go de RAM, Windows 11 Enterprise
- Versions : Node v26.14.0, PostgreSQL 18.7, k6 v2.4.0
- Conditions : k6, l'API et PostgreSQL tournent sur la même machine, sans latence réseau.

| Cas | Scénario | Requêtes | Req/s | Médiane (ms) | p95 (ms) | Max (ms) | Résultat |
|---|---|---|---|---|---|---|---|
| TP30 | Référence : GET /api/health à 200 requêtes/s | 3001 | 200 | 0.5 | 1.1 | 7.8 | Réussi |
| TP31 | Vérification de disponibilité à 100 requêtes/s | 1501 | 100 | 2.6 | 3.5 | 54.6 | Réussi |
| TP32 | Historique court (5 réservations) à 100 requêtes/s | 1501 | 100 | 2.8 | 3.6 | 10.6 | Réussi |
| TP33 | Historique long (1 000 réservations) à 20 requêtes/s | 301 | 20 | 17.0 | 33.5 | 41.3 | Réussi |
| TP34 | Réservations réparties sur 20 salles à 50 requêtes/s | 751 | 50 | 4.6 | 6.4 | 18.9 | Réussi |
| TP35 | Réservations dans une seule salle à 50 requêtes/s | 751 | 50 | 4.6 | 6.5 | 13.6 | Réussi |
| TP36 | 50 utilisateurs en concurrence sur les 20 mêmes créneaux | 1000 | 1740 | 24.2 | 55.4 | 213.5 | Réussi |
| TP37 | 500 annulations par 10 utilisateurs simultanés | 500 | 1679 | 4.7 | 11.3 | 22.4 | Réussi |
| TP38 | Charge mixte jusqu'à 50 utilisateurs | 31032 | 1241 | 15.7 | 92.7 | 1695.5 | Réussi |
| TP39 | Pic de charge de 5 à 100 utilisateurs en 2 s | 23747 | 1187 | 45.5 | 126.3 | 936.3 | Réussi |

## Détail des seuils

### TP30

- OK http_req_duration p(95)<100
- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_failed rate==0

### TP31

- OK http_req_duration p(95)<200
- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_failed rate==0

### TP32

- OK checks rate==1
- OK http_req_duration p(95)<200
- OK dropped_iterations count==0
- OK http_req_failed rate==0

### TP33

- OK checks rate==1
- OK http_req_failed rate==0
- OK dropped_iterations count==0
- OK http_req_duration p(95)<500

### TP34

- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_failed rate==0
- OK http_req_duration p(95)<300

### TP35

- OK checks rate==1
- OK http_req_failed rate==0
- OK http_req_duration p(95)<500
- OK dropped_iterations count==0

### TP36

- OK dropped_iterations count==0
- OK reservations_creees count==20
- OK checks rate==1
- OK http_req_duration p(95)<1000
- OK http_req_failed rate==0
- OK reservations_refusees count==980
- OK 20 réservations en base (trouvées : 20)

### TP37

- OK http_req_failed rate==0
- OK http_req_duration p(95)<300
- OK dropped_iterations count==0
- OK checks rate==1

### TP38

- OK dropped_iterations count==0
- OK http_req_duration p(95)<500
- OK checks rate==1
- OK http_req_failed rate==0

### TP39

- OK dropped_iterations count==0
- OK checks rate==1
- OK http_req_failed rate==0
- OK http_req_duration p(95)<1000
