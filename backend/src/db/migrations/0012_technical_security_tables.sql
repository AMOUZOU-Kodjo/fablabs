CREATE TABLE idempotency_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope varchar(128) NOT NULL,
  key_hash varchar(64) NOT NULL,
  actor_id uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  request_hash varchar(64) NOT NULL,
  status varchar(16) NOT NULL CHECK (status IN ('in_progress','completed')),
  response_status int NULL,
  response_body jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  UNIQUE (scope, key_hash, actor_id)
);
CREATE INDEX idempotency_keys_expires_idx ON idempotency_keys(expires_at);

CREATE TABLE rate_limit_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope varchar(32) NOT NULL CHECK (scope IN ('ip','account','route')),
  key_hash varchar(64) NOT NULL,
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  counter int NOT NULL DEFAULT 0,
  locked_until timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scope, key_hash)
);
CREATE INDEX rate_limit_counters_window_end_idx ON rate_limit_counters(window_end);
