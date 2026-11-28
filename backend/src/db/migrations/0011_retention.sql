CREATE TABLE retention_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(64) NOT NULL UNIQUE,
  target_table varchar(64) NOT NULL,
  retention_days int NOT NULL CHECK (retention_days >= 0),
  action varchar(32) NOT NULL CHECK (action IN ('delete','anonymize','archive')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE retention_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id uuid NULL REFERENCES retention_policies(id) ON DELETE RESTRICT,
  status varchar(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','completed','failed')),
  dry_run boolean NOT NULL DEFAULT false,
  started_at timestamptz NULL,
  finished_at timestamptz NULL,
  details jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
