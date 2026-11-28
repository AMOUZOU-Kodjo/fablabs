CREATE TABLE regions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(32) NOT NULL UNIQUE,
  name_fr varchar(120) NOT NULL,
  name_en varchar(120) NULL,
  latitude numeric(9,6) NULL,
  longitude numeric(9,6) NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region_id uuid NOT NULL REFERENCES regions(id) ON DELETE RESTRICT,
  address_line varchar(255) NULL,
  city varchar(120) NULL,
  postal_code varchar(16) NULL,
  latitude numeric(9,6) NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude numeric(9,6) NULL CHECK (longitude BETWEEN -180 AND 180),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug varchar(160) NOT NULL UNIQUE,
  org_type varchar(32) NOT NULL CHECK (org_type IN ('fablab','school','training','ngo','company','public_institution','other')),
  location_id uuid NULL REFERENCES locations(id) ON DELETE RESTRICT,
  website varchar(1024) NULL,
  email_public varchar(320) NULL,
  phone_public varchar(32) NULL,
  logo_url varchar(1024) NULL,
  verification_status varchar(32) NOT NULL DEFAULT 'draft' CHECK (verification_status IN ('draft','under_review','needs_more_info','verified','rejected','suspended','expired')),
  verification_expires_at timestamptz NULL,
  is_published boolean NOT NULL DEFAULT false,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX organizations_status_idx ON organizations(verification_status);
CREATE INDEX organizations_published_idx ON organizations(is_published);
CREATE TRIGGER trg_organizations_updated_at BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE organization_translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  lang lang_code NOT NULL,
  name varchar(200) NOT NULL,
  description text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, lang)
);

CREATE TABLE organization_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  member_role varchar(32) NOT NULL CHECK (member_role IN ('owner','staff','contributor')),
  is_representative boolean NOT NULL DEFAULT false,
  status varchar(32) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','revoked')),
  invited_by uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  joined_at timestamptz NULL,
  left_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);
CREATE INDEX organization_memberships_user_idx ON organization_memberships(user_id, status);

CREATE TABLE organization_verification_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  submitted_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status varchar(32) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','under_review','needs_more_info','verified','rejected','suspended','expired')),
  assigned_to uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  decided_by uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  decision_reason text NULL,
  submitted_at timestamptz NULL,
  decided_at timestamptz NULL,
  expires_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX organization_verification_cases_org_status_idx ON organization_verification_cases(organization_id, status);
CREATE UNIQUE INDEX organization_verification_one_open_uidx ON organization_verification_cases(organization_id) WHERE status IN ('under_review','needs_more_info');

CREATE TABLE files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_provider varchar(16) NOT NULL CHECK (storage_provider IN ('r2','cloudinary')),
  storage_key varchar(512) NOT NULL UNIQUE,
  purpose varchar(32) NOT NULL CHECK (purpose IN ('archive_document','archive_image','verification_evidence','avatar','organization_logo')),
  original_filename varchar(255) NOT NULL,
  mime_type varchar(128) NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size > 0),
  sha256 varchar(64) NOT NULL,
  scan_status varchar(32) NOT NULL DEFAULT 'pending' CHECK (scan_status IN ('pending','clean','infected','unavailable')),
  access_class varchar(32) NOT NULL DEFAULT 'private' CHECK (access_class IN ('public','private','restricted','confidential')),
  uploaded_by uuid NULL REFERENCES users(id) ON DELETE RESTRICT,
  verified_at timestamptz NULL,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX files_purpose_access_idx ON files(purpose, access_class);
CREATE INDEX files_scan_idx ON files(scan_status);

CREATE TABLE verification_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES organization_verification_cases(id) ON DELETE RESTRICT,
  file_id uuid NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  evidence_type varchar(32) NOT NULL CHECK (evidence_type IN ('statute','registration','letter','website_proof','photo','other')),
  note text NULL,
  added_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
