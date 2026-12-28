CREATE TABLE events (
  id text PRIMARY KEY,
  organizer_id text NOT NULL REFERENCES users (id),
  name text NOT NULL,
  starts_at timestamptz NOT NULL,
  location text NOT NULL,
  capacity int NOT NULL CHECK (capacity >= 1),
  price_cents int NOT NULL CHECK (price_cents > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX events_organizer_id ON events (organizer_id);

CREATE TABLE tickets (
  id text PRIMARY KEY,
  event_id text NOT NULL REFERENCES events (id),
  code text NOT NULL UNIQUE,
  status text NOT NULL
    CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled', 'refunded')),
  price_cents int NOT NULL,
  channel text NOT NULL CHECK (channel IN ('web', 'partner')),
  buyer_id text REFERENCES users (id),
  buyer_email text NOT NULL,
  card_last4 text NOT NULL CHECK (card_last4 ~ '^\d{4}$'),
  checked_in_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX tickets_event_id_status ON tickets (event_id, status);
CREATE INDEX tickets_buyer_id_created_at ON tickets (buyer_id, created_at);

-- Única definição de vagas ocupadas e disponíveis (R05).
CREATE VIEW event_seats AS
SELECT e.id AS event_id,
       s.occupied,
       CASE WHEN e.status = 'cancelled' THEN 0 ELSE e.capacity - s.occupied END AS available
  FROM events e
 CROSS JOIN LATERAL (
   SELECT count(*)::int AS occupied
     FROM tickets t
    WHERE t.event_id = e.id AND t.status IN ('pending', 'confirmed')
 ) s;
