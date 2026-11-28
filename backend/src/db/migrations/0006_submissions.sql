CREATE TABLE content_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_item_id uuid NOT NULL REFERENCES archive_items(id) ON DELETE RESTRICT,
  version_number int NOT NULL CHECK (version_number > 0),
  payload jsonb NOT NULL,
  is_major_change boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (archive_item_id, version_number)
);

CREATE TABLE submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_item_id uuid NOT NULL REFERENCES archive_items(id) ON DELETE RESTRICT,
  submitter_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  submission_kind varchar(32) NOT NULL CHECK (submission_kind IN ('new','update','correction','verification_related')),
  editorial_status varchar(32) NOT NULL DEFAULT 'submitted' CHECK (editorial_status IN ('submitted','in_review','corrections_requested','approved','published','suspended','archived','rejected')),
  approval_mode varchar(32) NOT NULL CHECK (approval_mode IN ('single','reinforced','dual')),
  required_approvals smallint NOT NULL CHECK (required_approvals BETWEEN 1 AND 2),
  current_version_id uuid NOT NULL REFERENCES content_versions(id) ON DELETE RESTRICT,
  assigned_moderator_id uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  sla_due_at timestamptz NULL,
  sla_suspended_at timestamptz NULL,
  sla_elapsed_ms bigint NOT NULL DEFAULT 0,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT submissions_approval_ck CHECK ((approval_mode='dual' AND required_approvals=2) OR (approval_mode IN ('single','reinforced') AND required_approvals=1))
);
CREATE INDEX submissions_status_sla_idx ON submissions(editorial_status, sla_due_at);
CREATE INDEX submissions_assigned_idx ON submissions(assigned_moderator_id);
CREATE INDEX submissions_submitter_idx ON submissions(submitter_id);
CREATE UNIQUE INDEX submissions_one_active_uidx ON submissions(archive_item_id) WHERE editorial_status IN ('submitted','in_review','corrections_requested');

ALTER TABLE archive_items ADD CONSTRAINT archive_items_current_version_fk FOREIGN KEY (current_version_id) REFERENCES content_versions(id) ON DELETE RESTRICT;

CREATE TABLE review_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES submissions(id) ON DELETE RESTRICT,
  content_version_id uuid NOT NULL REFERENCES content_versions(id) ON DELETE RESTRICT,
  moderator_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  decision varchar(32) NOT NULL CHECK (decision IN ('approve','request_changes','reject')),
  approval_index smallint NULL CHECK (approval_index IN (1,2)),
  comment text NULL,
  invalidated_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (submission_id, content_version_id, moderator_id)
);
CREATE UNIQUE INDEX review_decisions_approval_uidx ON review_decisions(submission_id, content_version_id, approval_index) WHERE invalidated_at IS NULL AND decision='approve' AND approval_index IS NOT NULL;

CREATE TABLE submission_state_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES submissions(id) ON DELETE RESTRICT,
  from_status varchar(32) NULL,
  to_status varchar(32) NOT NULL,
  actor_id uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  reason text NULL,
  sla_action varchar(32) NULL CHECK (sla_action IN ('started','suspended','resumed','deadline_alert_75','deadline_alert_due','replacement_proposed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX submission_state_history_sub_idx ON submission_state_history(submission_id, created_at);
