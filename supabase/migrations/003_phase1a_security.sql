-- Phase 1A security remediation:
-- 1) Invitation token hashing
-- 2) Shared rate-limit storage
-- 3) SUPER_ADMIN bootstrap lock
-- 4) Atomic invitation acceptance

-- ---------------------------------------------------------------------------
-- Invitation tokens: store only SHA-256 hashes
-- ---------------------------------------------------------------------------
ALTER TABLE invitations
  ADD COLUMN IF NOT EXISTS token_hash TEXT;

-- Hash any existing plaintext tokens in place (one-way migration).
UPDATE invitations
SET token_hash = encode(digest(token, 'sha256'), 'hex')
WHERE token_hash IS NULL
  AND token IS NOT NULL;

ALTER TABLE invitations
  ALTER COLUMN token_hash SET NOT NULL;

ALTER TABLE invitations
  DROP CONSTRAINT IF EXISTS invitations_token_key;

DROP INDEX IF EXISTS idx_invitations_token;

ALTER TABLE invitations
  DROP COLUMN IF EXISTS token;

CREATE UNIQUE INDEX IF NOT EXISTS idx_invitations_token_hash
  ON invitations(token_hash);

ALTER TABLE invitations
  ALTER COLUMN token_hash SET DEFAULT NULL;

-- Remove insecure DB-side plaintext token generation default
ALTER TABLE invitations
  ALTER COLUMN token_hash DROP DEFAULT;

-- ---------------------------------------------------------------------------
-- Atomic invitation claim (prevents double-accept races)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION claim_invitation_by_token_hash(p_token_hash TEXT)
RETURNS invitations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  claimed invitations;
BEGIN
  UPDATE invitations
  SET
    status = 'ACCEPTED',
    accepted_at = NOW()
  WHERE token_hash = p_token_hash
    AND status = 'PENDING'
    AND expires_at > NOW()
  RETURNING * INTO claimed;

  IF claimed.id IS NULL THEN
    RAISE EXCEPTION 'invalid_or_expired_invitation'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN claimed;
END;
$$;

REVOKE ALL ON FUNCTION claim_invitation_by_token_hash(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION claim_invitation_by_token_hash(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION claim_invitation_by_token_hash(TEXT) TO service_role;

-- ---------------------------------------------------------------------------
-- Shared rate-limit buckets (works across serverless instances)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY,
  hit_count INTEGER NOT NULL DEFAULT 0,
  window_starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE rate_limit_buckets ENABLE ROW LEVEL SECURITY;

-- No direct client access; only SECURITY DEFINER RPC / service role.
CREATE OR REPLACE FUNCTION check_rate_limit(
  p_bucket_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  bucket rate_limit_buckets;
  now_ts TIMESTAMPTZ := NOW();
BEGIN
  IF p_limit < 1 OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'invalid_rate_limit_config';
  END IF;

  INSERT INTO rate_limit_buckets (bucket_key, hit_count, window_starts_at, updated_at)
  VALUES (p_bucket_key, 1, now_ts, now_ts)
  ON CONFLICT (bucket_key) DO UPDATE
  SET
    hit_count = CASE
      WHEN rate_limit_buckets.window_starts_at + make_interval(secs => p_window_seconds) < now_ts
        THEN 1
      ELSE rate_limit_buckets.hit_count + 1
    END,
    window_starts_at = CASE
      WHEN rate_limit_buckets.window_starts_at + make_interval(secs => p_window_seconds) < now_ts
        THEN now_ts
      ELSE rate_limit_buckets.window_starts_at
    END,
    updated_at = now_ts
  RETURNING * INTO bucket;

  RETURN bucket.hit_count <= p_limit;
END;
$$;

REVOKE ALL ON FUNCTION check_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION check_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION check_rate_limit(TEXT, INTEGER, INTEGER) TO authenticated;

-- ---------------------------------------------------------------------------
-- SUPER_ADMIN bootstrap lock (single-use)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_bootstrap_state (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE),
  super_admin_bootstrapped_at TIMESTAMPTZ,
  super_admin_user_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_bootstrap_state (id)
VALUES (TRUE)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE app_bootstrap_state ENABLE ROW LEVEL SECURITY;

-- No policies for anon/authenticated — service role only via admin client.
