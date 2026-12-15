-- Schéma de la base de données MoyenBooking.
-- Nécessite PostgreSQL 13+ (gen_random_uuid intégré) et l'extension btree_gist.
-- Idempotent : peut être exécuté plusieurs fois sur la même base.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      text NOT NULL UNIQUE CHECK (char_length(username) BETWEEN 3 AND 50),
  email         text NOT NULL,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- L'unicité de l'e-mail ignore la casse.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (lower(email));

CREATE TABLE IF NOT EXISTS rooms (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL UNIQUE,
  capacity   integer NOT NULL CHECK (capacity > 0),
  amenities  text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- La disponibilité d'une salle est calculée à partir des réservations actives ; aucune colonne ne la stocke.
CREATE TABLE IF NOT EXISTS bookings (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_id      uuid NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  start_at     timestamptz NOT NULL,
  end_at       timestamptz NOT NULL,
  cancelled_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookings_positive_interval CHECK (end_at > start_at),
  -- Deux réservations actives d'une même salle ne peuvent pas se chevaucher. Les intervalles sont
  -- semi-ouverts ('[)') : des créneaux adjacents comme 10:00-11:00 et 11:00-12:00 sont autorisés.
  -- Appliqué par PostgreSQL : des requêtes simultanées ne peuvent pas le contourner (SQLSTATE 23P01).
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
  ) WHERE (cancelled_at IS NULL)
);

CREATE INDEX IF NOT EXISTS bookings_user_start_idx ON bookings (user_id, start_at);
