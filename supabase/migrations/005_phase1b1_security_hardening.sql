-- Phase 1B.1 Security Hardening: SECURITY DEFINER functions with SET search_path
-- This migration hardens all SECURITY DEFINER functions by adding SET search_path = public, pg_temp
-- to prevent search path injection attacks (CVE-2024-10737 class vulnerability)

-- ============================================================
-- Migration 001 functions (7 functions)
-- ============================================================

-- 1. handle_new_user function
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- Create profile for new user
    INSERT INTO profiles (id, email, full_name, created_at, updated_at)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        NOW(),
        NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        updated_at = NOW();

    RETURN NEW;
END;
$$;

-- 2. has_role function
CREATE OR REPLACE FUNCTION has_role(user_uuid UUID, role_name user_role)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  result BOOLEAN;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM user_roles
    WHERE user_id = user_uuid AND role = role_name
      AND (expires_at IS NULL OR expires_at > now())
  ) INTO result;
  RETURN result;
END;
$$;

-- 3. get_user_highest_role function
CREATE OR REPLACE FUNCTION get_user_highest_role(user_uuid UUID)
RETURNS user_role
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  result user_role;
BEGIN
  SELECT role INTO result
  FROM user_roles
  WHERE user_id = user_uuid
    AND (expires_at IS NULL OR expires_at > now())
  ORDER BY CASE role
    WHEN 'SUPER_ADMIN' THEN 4
    WHEN 'PICNIC_ADMIN' THEN 3
    WHEN 'MEMBER' THEN 2
    ELSE 1
  END DESC
  LIMIT 1;
  RETURN COALESCE(result, 'MEMBER');
END;
$$;

-- 4. is_family_head function
CREATE OR REPLACE FUNCTION is_family_head(user_uuid UUID, family_uuid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  result BOOLEAN;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM family_members
    WHERE user_id = user_uuid AND family_id = family_uuid AND family_role = 'HEAD'
  ) INTO result;
  RETURN result;
END;
$$;

-- 5. get_family_members function
CREATE OR REPLACE FUNCTION get_family_members(family_uuid UUID)
RETURNS TABLE (
  id UUID,
  family_id UUID,
  user_id UUID,
  role family_role,
  display_order INTEGER,
  joined_at TIMESTAMPTZ,
  profile_id UUID,
  profile_email TEXT,
  profile_full_name TEXT,
  profile_avatar_url TEXT,
  profile_phone TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN QUERY
  SELECT
    fm.id,
    fm.family_id,
    fm.user_id,
    fm.role,
    fm.display_order,
    fm.joined_at,
    p.id as profile_id,
    p.email as profile_email,
    p.full_name as profile_full_name,
    p.avatar_url as profile_avatar_url,
    p.phone as profile_phone
  FROM family_members fm
  JOIN profiles p ON p.id = fm.user_id
  WHERE fm.family_id = family_uuid
  ORDER BY fm.display_order, fm.joined_at;
END;
$$;

-- 6. get_picnic_financial_summary function
CREATE OR REPLACE FUNCTION get_picnic_financial_summary(picnic_uuid UUID)
RETURNS TABLE (
  total_pledged_paise BIGINT,
  total_received_paise BIGINT,
  total_expenses_paise BIGINT,
  net_balance_paise BIGINT,
  contributor_count BIGINT,
  expense_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE(SUM(CASE WHEN c.status IN ('PLEDGED', 'RECEIVED') THEN c.amount_paise ELSE 0 END), 0) as total_pledged_paise,
    COALESCE(SUM(CASE WHEN c.status = 'RECEIVED' THEN c.amount_paise ELSE 0 END), 0) as total_received_paise,
    COALESCE(SUM(e.amount_paise), 0) as total_expenses_paise,
    COALESCE(SUM(CASE WHEN c.status = 'RECEIVED' THEN c.amount_paise ELSE 0 END), 0) - COALESCE(SUM(e.amount_paise), 0) as net_balance_paise,
    COUNT(DISTINCT c.user_id) FILTER (WHERE c.status IN ('PLEDGED', 'RECEIVED')) as contributor_count,
    COUNT(e.id) as expense_count
  FROM contributions c
  FULL OUTER JOIN expenses e ON e.picnic_id = c.picnic_id
  WHERE c.picnic_id = picnic_uuid OR e.picnic_id = picnic_uuid;
END;
$$;

-- 7. log_audit_event function (note: parameter order fixed in 001_initial_schema.sql)
CREATE OR REPLACE FUNCTION log_audit_event(
  p_action TEXT,
  p_resource_type TEXT,
  p_user_id UUID DEFAULT NULL,
  p_resource_id UUID DEFAULT NULL,
  p_old_values JSONB DEFAULT NULL,
  p_new_values JSONB DEFAULT NULL,
  p_ip_address INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO audit_logs (user_id, action, resource_type, resource_id, old_values, new_values, ip_address, user_agent)
  VALUES (p_user_id, p_action, p_resource_type, p_resource_id, p_old_values, p_new_values, p_ip_address, p_user_agent);
END;
$$;

-- ============================================================
-- Migration 003 functions (2 functions)
-- ============================================================

-- 8. claim_invitation_by_token_hash function
CREATE OR REPLACE FUNCTION claim_invitation_by_token_hash(p_token_hash TEXT)
RETURNS invitations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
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

-- 9. check_rate_limit function
CREATE OR REPLACE FUNCTION check_rate_limit(
  p_bucket_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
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

-- ============================================================
-- Migration 004 functions (2 functions)
-- ============================================================

-- 10. get_picnic_budget_summary function
CREATE OR REPLACE FUNCTION get_picnic_budget_summary(picnic_uuid UUID, requesting_user UUID DEFAULT auth.uid())
RETURNS TABLE (
  category_id UUID,
  category_name TEXT,
  allocated_amount_paise BIGINT,
  spent_amount_paise BIGINT,
  committed_amount_paise BIGINT,
  remaining_amount_paise BIGINT,
  is_family_head BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  is_head BOOLEAN;
  family_uuid UUID;
BEGIN
  -- Check if user is family head for this picnic's family
  SELECT p.family_id INTO family_uuid FROM picnics p WHERE p.id = picnic_uuid;

  IF family_uuid IS NOT NULL THEN
    SELECT is_family_head(requesting_user, family_uuid) INTO is_head;
  ELSE
    is_head := FALSE;
  END IF;

  RETURN QUERY
  SELECT
    bc.id as category_id,
    bc.name as category_name,
    bc.allocated_amount_paise,
    COALESCE(b.spent_amount_paise, 0) as spent_amount_paise,
    COALESCE(b.committed_amount_paise, 0) as committed_amount_paise,
    bc.allocated_amount_paise - COALESCE(b.spent_amount_paise, 0) - COALESCE(b.committed_amount_paise, 0) as remaining_amount_paise,
    is_head
  FROM budget_categories bc
  LEFT JOIN budgets b ON b.category_id = bc.id AND b.picnic_id = bc.picnic_id
  WHERE bc.picnic_id = picnic_uuid
  ORDER BY bc.display_order, bc.name;
END;
$$;

-- 11. get_picnic_contribution_adjustments function
CREATE OR REPLACE FUNCTION get_picnic_contribution_adjustments(picnic_uuid UUID)
RETURNS TABLE (
  id UUID,
  contribution_id UUID,
  user_id UUID,
  user_name TEXT,
  adjustment_type TEXT,
  amount_paise BIGINT,
  reason TEXT,
  status TEXT,
  adjusted_by UUID,
  adjusted_by_name TEXT,
  approved_by UUID,
  approved_by_name TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN QUERY
  SELECT
    ca.id,
    ca.contribution_id,
    c.user_id,
    p.full_name as user_name,
    ca.adjustment_type,
    ca.amount_paise,
    ca.reason,
    ca.status,
    ca.adjusted_by,
    adj_p.full_name as adjusted_by_name,
    ca.approved_by,
    app_p.full_name as approved_by_name,
    ca.created_at
  FROM contribution_adjustments ca
  JOIN contributions c ON c.id = ca.contribution_id
  JOIN profiles p ON p.id = c.user_id
  JOIN profiles adj_p ON adj_p.id = ca.adjusted_by
  LEFT JOIN profiles app_p ON app_p.id = ca.approved_by
  WHERE c.picnic_id = picnic_uuid
  ORDER BY ca.created_at DESC;
END;
$$;