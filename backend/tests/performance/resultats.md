# Résultats des tests de performance

Fichier généré par `npm run test:perf` : ne pas le modifier à la main.

- Date : 2026-12-15T21:41:24.085Z
- Machine : Intel(R) Core(TM) Ultra 5 235U, 14 cœurs logiques, 15 Go de RAM, Windows 11 Enterprise
- Versions : Node v26.14.0, PostgreSQL 18.7, k6 v2.4.0
- Conditions : k6, l'API et PostgreSQL tournent sur la même machine, sans latence réseau.

| Cas | Scénario | Requêtes | Req/s | Médiane (ms) | p95 (ms) | Max (ms) | Résultat |
|---|---|---|---|---|---|---|---|
| TP30 | Référence : GET /api/health à 200 requêtes/s | 3001 | 200 | 0.8 | 1.5 | 63.5 | Réussi |
| TP31 | Vérification de disponibilité à 100 requêtes/s | 1501 | 100 | 2.8 | 3.7 | 73.6 | Réussi |
| TP32 | Historique court (5 réservations) à 100 requêtes/s | 1500 | 100 | 3.0 | 4.0 | 8.8 | Réussi |
| TP33 | Historique long (1 000 réservations) à 20 requêtes/s | 300 | 20 | 21.4 | 40.7 | 48.0 | Réussi |
| TP34 | Réservations réparties sur 20 salles à 50 requêtes/s | 750 | 50 | 4.0 | 5.6 | 183.4 | Réussi |
| TP35 | Réservations dans une seule salle à 50 requêtes/s | 751 | 50 | 4.0 | 5.4 | 133.4 | Réussi |
| TP36 | 50 utilisateurs en concurrence sur les 20 mêmes créneaux | 1000 | 1035 | 43.2 | 75.0 | 148.8 | Réussi |
| TP37 | 500 annulations par 10 utilisateurs simultanés | 500 | 1284 | 7.2 | 10.6 | 25.1 | Réussi |
| TP38 | Charge mixte jusqu'à 50 utilisateurs | 17437 | 697 | 59.1 | 115.3 | 613.7 | Réussi |
| TP39 | Pic de charge de 5 à 100 utilisateurs en 2 s | 15908 | 795 | 106.1 | 140.4 | 202.3 | Réussi |
| TP40 | Liste des 22 salles avec leur disponibilité à 100 requêtes/s | 1500 | 100 | 2.9 | 3.6 | 20.0 | Réussi |

## Détail des seuils

### TP30

- OK http_req_duration p(95)<100
- OK http_req_failed rate==0
- OK checks rate==1
- OK dropped_iterations count==0

### TP31

- OK http_req_failed rate==0
- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_duration p(95)<200

### TP32

- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_failed rate==0
- OK http_req_duration p(95)<200

### TP33

- OK dropped_iterations count==0
- OK checks rate==1
- OK http_req_duration p(95)<500
- OK http_req_failed rate==0

### TP34

- OK http_req_failed rate==0
- OK checks rate==1
- OK dropped_iterations count==0
- OK http_req_duration p(95)<300

### TP35

- OK http_req_duration p(95)<500
- OK checks rate==1
- OK http_req_failed rate==0
- OK dropped_iterations count==0

### TP36

- OK dropped_iterations count==0
- OK reservations_creees count==20
- OK http_req_failed rate==0
- OK checks rate==1
- OK http_req_duration p(95)<1000
- OK reservations_refusees count==980
- OK 20 réservations en base (trouvées : 20)

### TP37

- OK http_req_failed rate==0
- OK dropped_iterations count==0
- OK checks rate==1
- OK http_req_duration p(95)<300

### TP38

- OK http_req_duration p(95)<500
- OK http_req_failed rate==0
- OK checks rate==1
- OK dropped_iterations count==0

### TP39

- OK checks rate==1
- OK http_req_failed rate==0
- OK dropped_iterations count==0
- OK http_req_duration p(95)<1000

### TP40

- OK dropped_iterations count==0
- OK checks rate==1
- OK http_req_failed rate==0
- OK http_req_duration p(95)<200
