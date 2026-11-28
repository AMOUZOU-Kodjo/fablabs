CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  type varchar(64) NOT NULL,
  channel varchar(16) NOT NULL CHECK (channel IN ('in_app','email')),
  payload jsonb NOT NULL,
  read_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_read_idx ON notifications(user_id, read_at, created_at DESC);

CREATE TABLE notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  email_submission_updates boolean NOT NULL DEFAULT true,
  email_moderation_alerts boolean NOT NULL DEFAULT true,
  email_organization_updates boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type varchar(64) NOT NULL,
  aggregate_type varchar(64) NOT NULL,
  aggregate_id uuid NULL,
  payload jsonb NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','processed','failed','dead')),
  attempts int NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz NULL,
  last_error text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX outbox_events_status_available_idx ON outbox_events(status, available_at);

CREATE TABLE audit_logs (
  id bigserial PRIMARY KEY,
  actor_id uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  action varchar(96) NOT NULL,
  entity_type varchar(64) NOT NULL,
  entity_id varchar(64) NULL,
  result varchar(16) NOT NULL CHECK (result IN ('success','denied','failure')),
  request_id varchar(64) NULL,
  ip inet NULL,
  user_agent varchar(512) NULL,
  details jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_actor_idx ON audit_logs(actor_id, created_at DESC);
CREATE INDEX audit_logs_entity_idx ON audit_logs(entity_type, entity_id);
