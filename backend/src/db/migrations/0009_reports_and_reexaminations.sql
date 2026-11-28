CREATE TABLE content_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_item_id uuid NOT NULL REFERENCES archive_items(id) ON DELETE RESTRICT,
  reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  reason_code varchar(64) NOT NULL,
  risk_level varchar(16) NOT NULL CHECK (risk_level IN ('low','medium','high','critical')),
  description text NULL,
  status varchar(32) NOT NULL DEFAULT 'open' CHECK (status IN ('open','triaged','actioned','dismissed')),
  handled_by uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  resolution_note text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX content_reports_status_idx ON content_reports(status, risk_level);

CREATE TABLE reexamination_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_item_id uuid NOT NULL REFERENCES archive_items(id) ON DELETE RESTRICT,
  requested_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  grounds text NOT NULL,
  status varchar(32) NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_review','accepted','rejected')),
  decided_by uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  decision_note text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reexamination_requests_status_idx ON reexamination_requests(status);
