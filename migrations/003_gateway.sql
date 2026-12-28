-- Faz o papel do gateway externo: o que ele vai responder a cada ingresso, e quando.
CREATE TABLE gateway_requests (
  ticket_id text PRIMARY KEY REFERENCES tickets (id),
  outcome text NOT NULL CHECK (outcome IN ('approved', 'declined')),
  due_at timestamptz NOT NULL,
  delivered_at timestamptz
);

CREATE INDEX gateway_requests_due_at ON gateway_requests (due_at) WHERE delivered_at IS NULL;
