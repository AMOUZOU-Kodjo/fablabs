CREATE TABLE official_source_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_item_id uuid NOT NULL REFERENCES archive_items(id) ON DELETE RESTRICT,
  source_name varchar(255) NOT NULL,
  source_url varchar(1024) NULL,
  source_reference varchar(255) NULL,
  verified_by uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  verified_at timestamptz NULL,
  note text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE publication_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_item_id uuid NOT NULL REFERENCES archive_items(id) ON DELETE RESTRICT,
  license_code varchar(64) NULL,
  attribution_text text NULL,
  reuse_allowed boolean NOT NULL DEFAULT false,
  granted_by varchar(255) NULL,
  valid_from timestamptz NULL,
  valid_to timestamptz NULL,
  created_by uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX publication_authorizations_archive_idx ON publication_authorizations(archive_item_id);
