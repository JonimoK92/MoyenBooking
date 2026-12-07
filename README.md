# MoyenBooking

Mini-application de réservation de salles (projet du module Tests logiciels).

## Base de données

Le schéma PostgreSQL se trouve dans [`backend/db/schema.sql`](backend/db/schema.sql). Il nécessite PostgreSQL 13 ou plus récent et l'extension `btree_gist` (créée par le script). Le script est idempotent : on peut le relancer sans erreur.

Appliquer le schéma (base de développement puis base de test) :

```bash
psql "$DATABASE_URL" -f backend/db/schema.sql
psql "$DATABASE_TEST_URL" -f backend/db/schema.sql
```

Tables :

- `users` : comptes utilisateurs ; l'unicité de l'e-mail ignore la casse ; seul le hash bcrypt du mot de passe est stocké.
- `rooms` : salles (nom, capacité, équipements). La disponibilité n'est pas stockée : elle est calculée à partir des réservations actives.
- `bookings` : réservations. Les créneaux sont semi-ouverts `[début, fin)` : 10h-11h et 11h-12h ne se chevauchent pas. Une annulation renseigne `cancelled_at` (la réservation reste dans l'historique et libère le créneau).

Règle anti-chevauchement : la contrainte `bookings_no_overlap` (`EXCLUDE USING gist`) interdit, dans PostgreSQL lui-même, deux réservations actives qui se chevauchent sur la même salle. Elle protège aussi contre les requêtes simultanées ; la violation lève l'erreur SQLSTATE `23P01`, que l'API traduira en HTTP 409. Le refus des créneaux dans le passé est vérifié côté serveur (une contrainte `CHECK` ne peut pas utiliser `now()`).
