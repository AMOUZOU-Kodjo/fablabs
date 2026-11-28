CREATE TABLE review_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES submissions(id) ON DELETE RESTRICT,
  moderator_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assignment_kind varchar(16) NOT NULL CHECK (assignment_kind IN ('manual','replacement')),
  justification text NULL,
  status varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','released')),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  released_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT review_assignments_justification_ck CHECK (assignment_kind <> 'manual' OR justification IS NOT NULL)
);
CREATE INDEX review_assignments_submission_idx ON review_assignments(submission_id, status);
CREATE INDEX review_assignments_moderator_idx ON review_assignments(moderator_id, status);
CREATE UNIQUE INDEX review_assignments_active_uidx ON review_assignments(submission_id, moderator_id) WHERE status='active';

CREATE TABLE assignment_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES submissions(id) ON DELETE RESTRICT,
  candidate_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  score numeric(6,3) NOT NULL,
  factors jsonb NOT NULL,
  rank smallint NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','accepted','rejected','superseded')),
  decided_by uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  decided_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assignment_recommendations_submission_idx ON assignment_recommendations(submission_id, rank);

CREATE TABLE moderator_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assignment_type varchar(32) NOT NULL CHECK (assignment_type IN ('specialized','national_main','national_replacement')),
  scope jsonb NOT NULL,
  granted_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  reason text NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_to timestamptz NULL,
  revoked_at timestamptz NULL,
  revoked_reason text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX moderator_assignments_user_idx ON moderator_assignments(user_id, valid_to);

CREATE TABLE moderator_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  kind varchar(32) NOT NULL CHECK (kind IN ('available','unavailable','vacation','sick_leave','other')),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  reason text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT moderator_availability_dates_ck CHECK (ends_at > starts_at)
);
CREATE INDEX moderator_availability_user_idx ON moderator_availability(user_id, starts_at, ends_at);

CREATE TABLE moderation_sla_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(64) NOT NULL UNIQUE,
  approval_mode varchar(32) NOT NULL CHECK (approval_mode IN ('single','reinforced','dual')),
  target_hours int NOT NULL CHECK (target_hours > 0),
  alert75_hours int NOT NULL CHECK (alert75_hours > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL UNIQUE,
  name_fr varchar(160) NOT NULL,
  name_en varchar(160) NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
