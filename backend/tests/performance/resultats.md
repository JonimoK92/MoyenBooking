# Résultats des tests de performance

Fichier généré par `npm run test:perf` : ne pas le modifier à la main.

- Date : 2026-12-15T21:17:32.853Z
- Machine : Intel(R) Core(TM) Ultra 5 235U, 14 cœurs logiques, 15 Go de RAM, Windows 11 Enterprise
- Versions : Node v26.14.0, PostgreSQL 18.7, k6 v2.4.0
- Conditions : k6, l'API et PostgreSQL tournent sur la même machine, sans latence réseau.

| Cas | Scénario | Requêtes | Req/s | Médiane (ms) | p95 (ms) | Max (ms) | Résultat |
|---|---|---|---|---|---|---|---|
| TP30 | Référence : GET /api/health à 200 requêtes/s | 3001 | 200 | 0.5 | 1.1 | 4.4 | Réussi |
| TP31 | Vérification de disponibilité à 100 requêtes/s | 1501 | 100 | 3.0 | 34.0 | 440.3 | Réussi |
| TP32 | Historique court (5 réservations) à 100 requêtes/s | 1501 | 100 | 3.9 | 9.5 | 300.9 | Réussi |
| TP33 | Historique long (1 000 réservations) à 20 requêtes/s | 301 | 20 | 28.6 | 87.0 | 406.3 | Réussi |
| TP34 | Réservations réparties sur 20 salles à 50 requêtes/s | 751 | 50 | 3.7 | 5.1 | 254.8 | Réussi |
| TP35 | Réservations dans une seule salle à 50 requêtes/s | 750 | 50 | 3.1 | 4.1 | 11.1 | Réussi |
| TP36 | 50 utilisateurs en concurrence sur les 20 mêmes créneaux | 1000 | 1381 | 31.3 | 58.1 | 161.9 | Réussi |
| TP37 | 500 annulations par 10 utilisateurs simultanés | 500 | 1647 | 5.1 | 8.3 | 28.7 | Réussi |
| TP38 | Charge mixte jusqu'à 50 utilisateurs | 36553 | 1462 | 30.1 | 40.1 | 60.9 | Réussi |
| TP39 | Pic de charge de 5 à 100 utilisateurs en 2 s | 34525 | 1726 | 43.9 | 69.5 | 108.5 | Réussi |

## Détail des seuils

### TP30

- OK dropped_iterations count==0
- OK http_req_failed rate==0
- OK checks rate==1
- OK http_req_duration p(95)<100

### TP31

- OK checks rate==1
- OK http_req_duration p(95)<200
- OK http_req_failed rate==0
- OK dropped_iterations count==0

### TP32

- OK http_req_duration p(95)<200
- OK http_req_failed rate==0
- OK dropped_iterations count==0
- OK checks rate==1

### TP33

- OK http_req_duration p(95)<500
- OK dropped_iterations count==0
- OK checks rate==1
- OK http_req_failed rate==0

### TP34

- OK http_req_duration p(95)<300
- OK http_req_failed rate==0
- OK checks rate==1
- OK dropped_iterations count==0

### TP35

- OK checks rate==1
- OK http_req_duration p(95)<500
- OK dropped_iterations count==0
- OK http_req_failed rate==0

### TP36

- OK http_req_duration p(95)<1000
- OK http_req_failed rate==0
- OK reservations_creees count==20
- OK checks rate==1
- OK reservations_refusees count==980
- OK dropped_iterations count==0
- OK 20 réservations en base (trouvées : 20)

### TP37

- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_duration p(95)<300
- OK http_req_failed rate==0

### TP38

- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_duration p(95)<500
- OK http_req_failed rate==0

### TP39

- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_duration p(95)<1000
- OK http_req_failed rate==0
