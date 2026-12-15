-- Salles de départ de MoyenBooking.
-- Idempotent : une salle qui existe déjà (même nom) n'est ni dupliquée ni modifiée.

INSERT INTO rooms (name, capacity, amenities) VALUES
  ('Salle Ada Lovelace', 4, '{écran}'),
  ('Salle Turing', 8, '{écran,tableau blanc}'),
  ('Salle Grace Hopper', 12, '{vidéoprojecteur,tableau blanc}'),
  ('Salle Dijkstra', 20, '{vidéoprojecteur,visioconférence}'),
  ('Amphithéâtre Knuth', 80, '{vidéoprojecteur,micro}')
ON CONFLICT (name) DO NOTHING;
