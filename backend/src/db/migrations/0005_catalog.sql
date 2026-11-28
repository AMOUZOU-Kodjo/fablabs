CREATE TABLE archive_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_type varchar(32) NOT NULL CHECK (item_type IN ('project','document','equipment','event','resource')),
  organization_id uuid NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  location_id uuid NULL REFERENCES locations(id) ON DELETE RESTRICT,
  created_by uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  sensitivity varchar(32) NOT NULL DEFAULT 'public' CHECK (sensitivity IN ('public','internal','restricted','confidential')),
  visibility varchar(32) NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','authenticated','organization','explicit_permissions')),
  editorial_status varchar(32) NOT NULL DEFAULT 'draft' CHECK (editorial_status IN ('draft','submitted','in_review','corrections_requested','approved','published','suspended','archived','rejected')),
  official_status varchar(32) NOT NULL DEFAULT 'none' CHECK (official_status IN ('none','claimed','validated','contested')),
  publication_date timestamptz NULL,
  current_version_id uuid NULL,
  retention_policy_id uuid NULL,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT archive_items_public_visibility_ck CHECK (visibility <> 'public' OR sensitivity = 'public'),
  CONSTRAINT archive_items_published_date_ck CHECK (editorial_status <> 'published' OR publication_date IS NOT NULL)
);
CREATE INDEX archive_items_status_idx ON archive_items(editorial_status);
CREATE INDEX archive_items_sensitivity_idx ON archive_items(sensitivity);
CREATE INDEX archive_items_org_idx ON archive_items(organization_id);
CREATE INDEX archive_items_type_status_idx ON archive_items(item_type, editorial_status);

CREATE TABLE archive_item_translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_item_id uuid NOT NULL REFERENCES archive_items(id) ON DELETE RESTRICT,
  lang lang_code NOT NULL,
  title varchar(300) NOT NULL,
  summary text NULL,
  body text NULL,
  tags text[] NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (archive_item_id, lang)
);

CREATE TABLE projects (
  archive_item_id uuid PRIMARY KEY REFERENCES archive_items(id) ON DELETE RESTRICT,
  started_on date NULL,
  ended_on date NULL,
  budget numeric(14,2) NULL,
  currency varchar(3) NULL,
  status varchar(32) NULL CHECK (status IN ('planned','ongoing','completed','abandoned')),
  CONSTRAINT projects_dates_ck CHECK (ended_on IS NULL OR started_on IS NULL OR ended_on >= started_on)
);

CREATE TABLE project_contributors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(archive_item_id) ON DELETE RESTRICT,
  user_id uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  external_name varchar(160) NULL,
  role_label varchar(120) NULL,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_contributors_identity_ck CHECK (user_id IS NOT NULL OR external_name IS NOT NULL)
);
CREATE UNIQUE INDEX project_contributors_user_uidx ON project_contributors(project_id, user_id) WHERE user_id IS NOT NULL;

CREATE TABLE documents (
  archive_item_id uuid PRIMARY KEY REFERENCES archive_items(id) ON DELETE RESTRICT,
  doc_type varchar(32) NULL CHECK (doc_type IN ('report','manual','article','policy','other')),
  pages int NULL CHECK (pages > 0),
  language_primary lang_code NULL
);

CREATE TABLE equipment_models (
  archive_item_id uuid PRIMARY KEY REFERENCES archive_items(id) ON DELETE RESTRICT,
  manufacturer varchar(160) NULL,
  model_name varchar(160) NOT NULL,
  category varchar(64) NOT NULL,
  technical_specs jsonb NULL
);
CREATE INDEX equipment_models_category_idx ON equipment_models(category);

CREATE TABLE equipment_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES equipment_models(archive_item_id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  inventory_code varchar(64) NULL,
  condition_status varchar(32) NOT NULL DEFAULT 'unknown' CHECK (condition_status IN ('new','good','needs_maintenance','broken','retired')),
  acquired_on date NULL,
  is_publicly_listed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX equipment_units_org_inventory_uidx ON equipment_units(organization_id, inventory_code) WHERE inventory_code IS NOT NULL;

CREATE TABLE events (
  archive_item_id uuid PRIMARY KEY REFERENCES archive_items(id) ON DELETE RESTRICT,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NULL,
  event_format varchar(16) NULL CHECK (event_format IN ('onsite','online','hybrid')),
  registration_url varchar(1024) NULL,
  capacity int NULL,
  CONSTRAINT events_dates_ck CHECK (ends_at IS NULL OR ends_at >= starts_at)
);

CREATE TABLE archive_item_files (
  archive_item_id uuid NOT NULL REFERENCES archive_items(id) ON DELETE RESTRICT,
  file_id uuid NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  role varchar(32) NOT NULL DEFAULT 'attachment' CHECK (role IN ('main','attachment','thumbnail')),
  added_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (archive_item_id, file_id)
);
