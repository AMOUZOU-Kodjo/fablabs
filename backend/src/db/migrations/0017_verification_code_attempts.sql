ALTER TABLE auth_tokens ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0;

ALTER TABLE auth_tokens DROP CONSTRAINT IF EXISTS auth_tokens_token_hash_key;

CREATE UNIQUE INDEX IF NOT EXISTS auth_tokens_user_purpose_hash_uidx
  ON auth_tokens (user_id, purpose, token_hash);

CREATE INDEX IF NOT EXISTS auth_tokens_user_purpose_pending_idx
  ON auth_tokens (user_id, purpose, expires_at)
  WHERE consumed_at IS NULL;
