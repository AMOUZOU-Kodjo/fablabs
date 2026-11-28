ALTER TABLE files ADD COLUMN IF NOT EXISTS public_url varchar(1024) NULL;

ALTER TABLE files DROP CONSTRAINT IF EXISTS files_purpose_check;
ALTER TABLE files ADD CONSTRAINT files_purpose_check CHECK (purpose IN (
  'archive_document','archive_image','verification_evidence','report_evidence',
  'project_image','event_cover','profile_avatar','organization_logo','avatar','other'
));
