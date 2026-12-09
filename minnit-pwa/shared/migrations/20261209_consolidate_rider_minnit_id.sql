-- ==============================================================================
-- MIGRATION: 20261209_consolidate_rider_minnit_id
-- Description: Consolidate rider identification to minnit_id only and remove
--              the legacy Rider_ID column, trigger, generator functions, and
--              sequence. Preserves all existing rider records and minnit_id values.
-- ==============================================================================

-- 1. Migrate any legacy rider_device_sessions.rider_code values (e.g. MM0002) to minnit_id
UPDATE public.rider_device_sessions AS rds
SET rider_code = rp.minnit_id
FROM public.rider_profiles AS rp
WHERE rds.rider_id = rp.id
  AND rp.minnit_id IS NOT NULL
  AND (rds.rider_code IS NULL OR rds.rider_code IS DISTINCT FROM rp.minnit_id);

-- 2. Safety backfill: ensure every approved/verified rider has a valid minnit_id
--    (Pending riders stay NULL until admin approval per existing minnit_id workflow)
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT id
    FROM public.rider_profiles
    WHERE minnit_id IS NULL
      AND (
        COALESCE(verification_status, 'PENDING') = 'APPROVED'
        OR COALESCE(is_verified, false) = true
      )
    ORDER BY created_at ASC
  LOOP
    PERFORM public.assign_rider_minnit_id(r.id);
  END LOOP;
END;
$$;

-- 3. Update admin_approve_rider to look up by id, phone, or minnit_id (no Rider_ID)
CREATE OR REPLACE FUNCTION public.admin_approve_rider(
  p_rider_id TEXT,
  p_admin_identifier TEXT DEFAULT 'Master Admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_minnit_id TEXT;
  v_row_id    TEXT;
BEGIN
  -- Lookup rider by id, phone, or minnit_id
  SELECT id INTO v_row_id
  FROM public.rider_profiles
  WHERE id = p_rider_id OR phone = p_rider_id OR minnit_id = p_rider_id
  LIMIT 1;

  IF v_row_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Rider profile not found');
  END IF;

  -- Ensure minnit_id is generated and assigned
  v_minnit_id := public.assign_rider_minnit_id(v_row_id);

  -- Mark profile as approved
  UPDATE public.rider_profiles
  SET
    verification_status = 'APPROVED',
    is_verified = true,
    verification_step = 4,
    verified_at = now(),
    verified_by = p_admin_identifier,
    rejection_reason = NULL,
    updated_at = now()
  WHERE id = v_row_id;

  RETURN jsonb_build_object(
    'success', true,
    'rider_id', v_row_id,
    'minnit_id', v_minnit_id
  );
END;
$$;

-- 4. Update activate_rider_session to default rider_code from rider_profiles.minnit_id
CREATE OR REPLACE FUNCTION public.activate_rider_session(
  p_rider_id TEXT,
  p_session_token TEXT,
  p_rider_code TEXT DEFAULT NULL,
  p_device_info TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_new_session RECORD;
  v_resolved_code TEXT;
BEGIN
  v_resolved_code := NULLIF(TRIM(p_rider_code), '');
  IF v_resolved_code IS NULL THEN
    SELECT minnit_id INTO v_resolved_code
    FROM public.rider_profiles
    WHERE id = p_rider_id
    LIMIT 1;
  END IF;

  UPDATE public.rider_device_sessions
  SET is_active = false,
      invalidated_at = NOW()
  WHERE rider_id = p_rider_id
    AND is_active = true;

  INSERT INTO public.rider_device_sessions (
    id,
    rider_id,
    rider_code,
    session_token,
    device_info,
    is_active,
    created_at,
    last_active_at
  ) VALUES (
    gen_random_uuid()::text,
    p_rider_id,
    v_resolved_code,
    p_session_token,
    p_device_info,
    true,
    NOW(),
    NOW()
  )
  RETURNING * INTO v_new_session;

  BEGIN
    UPDATE public.rider_profiles
    SET active_session_token = p_session_token,
        active_session_updated_at = NOW()
    WHERE id = p_rider_id;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN jsonb_build_object(
    'success', true,
    'session_id', v_new_session.id,
    'rider_id', v_new_session.rider_id,
    'session_token', v_new_session.session_token,
    'is_active', v_new_session.is_active,
    'created_at', v_new_session.created_at
  );
END;
$$;

-- 5. Remove obsolete Rider_ID trigger, functions, sequence, constraint, index, and column
DROP TRIGGER IF EXISTS trigger_set_rider_id ON public.rider_profiles;
DROP FUNCTION IF EXISTS public.set_rider_id();
DROP FUNCTION IF EXISTS public.generate_rider_id();
DROP SEQUENCE IF EXISTS public.rider_id_seq;

ALTER TABLE public.rider_profiles
  DROP CONSTRAINT IF EXISTS rider_profiles_rider_id_unique;

DROP INDEX IF EXISTS public.rider_profiles_rider_id_unique;

ALTER TABLE public.rider_profiles
  DROP COLUMN IF EXISTS "Rider_ID";
