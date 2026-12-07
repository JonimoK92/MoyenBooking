-- MoyenBooking database schema.
-- Requires PostgreSQL 13+ (built-in gen_random_uuid) and the btree_gist extension.
-- Idempotent: safe to run several times on the same database.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      text NOT NULL UNIQUE CHECK (char_length(username) BETWEEN 3 AND 50),
  email         text NOT NULL,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Email uniqueness is case-insensitive.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (lower(email));

CREATE TABLE IF NOT EXISTS rooms (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL UNIQUE,
  capacity   integer NOT NULL CHECK (capacity > 0),
  amenities  text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Room availability is derived from active bookings; there is no availability column.
CREATE TABLE IF NOT EXISTS bookings (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_id      uuid NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  start_at     timestamptz NOT NULL,
  end_at       timestamptz NOT NULL,
  cancelled_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookings_positive_interval CHECK (end_at > start_at),
  -- Two active bookings of the same room cannot overlap. Intervals are half-open
  -- ('[)'), so adjacent slots such as 10:00-11:00 and 11:00-12:00 are allowed.
  -- Enforced by PostgreSQL, so concurrent requests cannot bypass it (SQLSTATE 23P01).
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
  ) WHERE (cancelled_at IS NULL)
);

CREATE INDEX IF NOT EXISTS bookings_user_start_idx ON bookings (user_id, start_at);
