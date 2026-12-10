-- ==============================================================================
-- MINNIT RIDER REWARDS SYSTEM – PRODUCTION MIGRATION
-- File: 20261210_minnit_rider_rewards_system.sql
-- Canonical Rider Identity: public.rider_profiles.minnit_id (MR-XXXXXX)
-- Timezone: Asia/Kolkata (IST)
-- ==============================================================================

-- ─── 0. PRE-FLIGHT SAFETY ────────────────────────────────────────────────────
-- Ensure rider_profiles.minnit_id is unique (already unique, safe guard)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.rider_profiles'::regclass
      AND contype = 'u'
      AND conname = 'rider_profiles_minnit_id_key'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'rider_profiles'
      AND indexdef ILIKE '%UNIQUE%minnit_id%'
  ) THEN
    ALTER TABLE public.rider_profiles ADD CONSTRAINT rider_profiles_minnit_id_key UNIQUE (minnit_id);
  END IF;
END $$;

-- ─── 1. REWARD CONFIGURATION TABLES (ADMIN-CONFIGURABLE) ─────────────────────

CREATE TABLE IF NOT EXISTS public.reward_cycles (
  id                  TEXT PRIMARY KEY,
  cycle_name          TEXT NOT NULL,
  cycle_start         TIMESTAMPTZ NOT NULL,
  cycle_end           TIMESTAMPTZ NOT NULL,
  mystery_box_target  INTEGER NOT NULL DEFAULT 40 CHECK (mystery_box_target > 0),
  max_mystery_prize   INTEGER NOT NULL DEFAULT 150 CHECK (max_mystery_prize > 0 AND max_mystery_prize <= 150),
  is_active           BOOLEAN NOT NULL DEFAULT false,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (cycle_end > cycle_start)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_reward_cycles_single_active
  ON public.reward_cycles (is_active)
  WHERE is_active = true;

CREATE TABLE IF NOT EXISTS public.reward_daily_mission_config (
  id                TEXT PRIMARY KEY DEFAULT 'default',
  target_deliveries INTEGER NOT NULL DEFAULT 10 CHECK (target_deliveries > 0),
  reward_amount     INTEGER NOT NULL DEFAULT 60 CHECK (reward_amount > 0),
  timezone          TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  is_active         BOOLEAN NOT NULL DEFAULT true,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reward_streak_config (
  id                     TEXT PRIMARY KEY DEFAULT 'default',
  required_active_days   INTEGER NOT NULL DEFAULT 7 CHECK (required_active_days > 0),
  min_deliveries_per_day INTEGER NOT NULL DEFAULT 1 CHECK (min_deliveries_per_day > 0),
  reward_amount          INTEGER NOT NULL DEFAULT 40 CHECK (reward_amount > 0),
  default_weekly_off_dow INTEGER[] NOT NULL DEFAULT '{}'::integer[],
  timezone               TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  eligibility_rule_notes TEXT NOT NULL DEFAULT 'At least 1 verified delivered order per eligible working day in Asia/Kolkata. Approved leave, scheduled weekly off-days, and verified system outages do not break an active streak.',
  is_active              BOOLEAN NOT NULL DEFAULT true,
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reward_spin_config (
  id                   TEXT PRIMARY KEY DEFAULT 'default',
  max_prize_amount     INTEGER NOT NULL DEFAULT 60 CHECK (max_prize_amount > 0 AND max_prize_amount <= 60),
  milestone_deliveries INTEGER DEFAULT NULL CHECK (milestone_deliveries IS NULL OR milestone_deliveries > 0),
  auto_unlock_enabled  BOOLEAN NOT NULL DEFAULT false,
  milestone_scope      TEXT NOT NULL DEFAULT 'CYCLE' CHECK (milestone_scope IN ('DAILY', 'CYCLE', 'LIFETIME')),
  is_active            BOOLEAN NOT NULL DEFAULT true,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reward_spin_slots (
  id             TEXT PRIMARY KEY,
  slot_index     INTEGER NOT NULL UNIQUE CHECK (slot_index >= 0 AND slot_index < 18),
  label          TEXT NOT NULL,
  prize_amount   INTEGER NOT NULL CHECK (prize_amount >= 0 AND prize_amount <= 60),
  is_win         BOOLEAN NOT NULL DEFAULT true,
  weight         NUMERIC(8,4) NOT NULL DEFAULT 1.0 CHECK (weight > 0),
  color_hex      TEXT NOT NULL,
  text_color_hex TEXT NOT NULL DEFAULT '#ffffff',
  is_active      BOOLEAN NOT NULL DEFAULT true,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reward_mystery_box_prizes (
  id              TEXT PRIMARY KEY,
  label           TEXT NOT NULL,
  prize_amount    INTEGER NOT NULL CHECK (prize_amount > 0 AND prize_amount <= 150),
  probability_pct NUMERIC(5,2) NOT NULL CHECK (probability_pct > 0 AND probability_pct <= 100),
  is_active       BOOLEAN NOT NULL DEFAULT true,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reward_level_config (
  level_key        TEXT PRIMARY KEY,
  level_name       TEXT NOT NULL,
  tier_order       INTEGER NOT NULL UNIQUE,
  min_deliveries   INTEGER NOT NULL CHECK (min_deliveries >= 0),
  max_deliveries   INTEGER NULL CHECK (max_deliveries IS NULL OR max_deliveries >= min_deliveries),
  badge_image_path TEXT NOT NULL,
  accent_color     TEXT NOT NULL,
  is_active        BOOLEAN NOT NULL DEFAULT true,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── 2. SEED INITIAL APPROVED BUSINESS CONFIGURATION ─────────────────────────

INSERT INTO public.reward_daily_mission_config (id, target_deliveries, reward_amount, timezone, is_active)
VALUES ('default', 10, 60, 'Asia/Kolkata', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.reward_streak_config (id, required_active_days, min_deliveries_per_day, reward_amount, default_weekly_off_dow, timezone, is_active)
VALUES ('default', 7, 1, 40, '{}'::integer[], 'Asia/Kolkata', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.reward_spin_config (id, max_prize_amount, milestone_deliveries, auto_unlock_enabled, milestone_scope, is_active)
VALUES ('default', 60, NULL, false, 'CYCLE', true)
ON CONFLICT (id) DO NOTHING;

-- 18 Spin & Win slots:
-- Better Luck Next Time: 3, ₹2: 3, ₹5: 3, ₹10: 2, ₹15: 1, ₹20: 1, ₹25: 1, ₹30: 1, ₹40: 1, ₹50: 1, ₹60: 1 = 18 slots
INSERT INTO public.reward_spin_slots (id, slot_index, label, prize_amount, is_win, weight, color_hex, text_color_hex, is_active)
VALUES
  ('SPIN_SLOT_00', 0,  'Better Luck', 0,  false, 1.0, '#1e293b', '#e2e8f0', true),
  ('SPIN_SLOT_01', 1,  '₹2',          2,  true,  1.0, '#059669', '#ffffff', true),
  ('SPIN_SLOT_02', 2,  '₹5',          5,  true,  1.0, '#f59e0b', '#0f172a', true),
  ('SPIN_SLOT_03', 3,  '₹10',         10, true,  1.0, '#047857', '#ffffff', true),
  ('SPIN_SLOT_04', 4,  '₹15',         15, true,  1.0, '#fbbf24', '#0f172a', true),
  ('SPIN_SLOT_05', 5,  '₹25',         25, true,  1.0, '#10b981', '#ffffff', true),
  ('SPIN_SLOT_06', 6,  'Better Luck', 0,  false, 1.0, '#334155', '#e2e8f0', true),
  ('SPIN_SLOT_07', 7,  '₹2',          2,  true,  1.0, '#059669', '#ffffff', true),
  ('SPIN_SLOT_08', 8,  '₹5',          5,  true,  1.0, '#f59e0b', '#0f172a', true),
  ('SPIN_SLOT_09', 9,  '₹50',         50, true,  1.0, '#065f46', '#fde68a', true),
  ('SPIN_SLOT_10', 10, '₹10',         10, true,  1.0, '#10b981', '#ffffff', true),
  ('SPIN_SLOT_11', 11, '₹20',         20, true,  1.0, '#fbbf24', '#0f172a', true),
  ('SPIN_SLOT_12', 12, 'Better Luck', 0,  false, 1.0, '#1e293b', '#e2e8f0', true),
  ('SPIN_SLOT_13', 13, '₹2',          2,  true,  1.0, '#059669', '#ffffff', true),
  ('SPIN_SLOT_14', 14, '₹5',          5,  true,  1.0, '#f59e0b', '#0f172a', true),
  ('SPIN_SLOT_15', 15, '₹30',         30, true,  1.0, '#047857', '#ffffff', true),
  ('SPIN_SLOT_16', 16, '₹40',         40, true,  1.0, '#064e3b', '#fde68a', true),
  ('SPIN_SLOT_17', 17, '₹60',         60, true,  1.0, '#d97706', '#ffffff', true)
ON CONFLICT (id) DO NOTHING;

-- Mystery Box Prize Pool (₹10, ₹20, ₹30, ₹50, ₹100, ₹150; sum = 100.00%)
INSERT INTO public.reward_mystery_box_prizes (id, label, prize_amount, probability_pct, is_active, sort_order)
VALUES
  ('MB_10',  '₹10 Cash Bonus',  10,  30.00, true, 1),
  ('MB_20',  '₹20 Cash Bonus',  20,  25.00, true, 2),
  ('MB_30',  '₹30 Cash Bonus',  30,  20.00, true, 3),
  ('MB_50',  '₹50 Cash Bonus',  50,  15.00, true, 4),
  ('MB_100', '₹100 Cash Bonus', 100, 7.00,  true, 5),
  ('MB_150', '₹150 Mega Bonus', 150, 3.00,  true, 6)
ON CONFLICT (id) DO NOTHING;

-- Rider Levels (0-99, 100-299, 300-599, 600-999, 1000+)
INSERT INTO public.reward_level_config (level_key, level_name, tier_order, min_deliveries, max_deliveries, badge_image_path, accent_color, is_active)
VALUES
  ('BRONZE',        'Bronze Rider',   1, 0,    99,   '/images/rewards/levels/bronze.png',   '#b45309', true),
  ('SILVER',        'Silver Rider',   2, 100,  299,  '/images/rewards/levels/silver.png',   '#64748b', true),
  ('GOLD',          'Gold Rider',     3, 300,  599,  '/images/rewards/levels/gold.png',     '#d97706', true),
  ('PLATINUM',      'Platinum Rider', 4, 600,  999,  '/images/rewards/levels/platinum.png', '#0f766e', true),
  ('MINNIT_LEGEND', 'Minnit Legend',  5, 1000, NULL, '/images/rewards/levels/legend.png',   '#991b1b', true)
ON CONFLICT (level_key) DO NOTHING;

-- Initial Active Reward Cycle (Current IST month if no active cycle exists)
INSERT INTO public.reward_cycles (id, cycle_name, cycle_start, cycle_end, mystery_box_target, max_mystery_prize, is_active)
SELECT
  'CYCLE_' || to_char(NOW() AT TIME ZONE 'Asia/Kolkata', 'YYYY_MM'),
  to_char(NOW() AT TIME ZONE 'Asia/Kolkata', 'FMMonth YYYY') || ' Reward Cycle',
  (date_trunc('month', NOW() AT TIME ZONE 'Asia/Kolkata')::timestamp AT TIME ZONE 'Asia/Kolkata'),
  ((date_trunc('month', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '1 month' - INTERVAL '1 millisecond')::timestamp AT TIME ZONE 'Asia/Kolkata'),
  40,
  150,
  true
WHERE NOT EXISTS (SELECT 1 FROM public.reward_cycles WHERE is_active = true);

-- ─── 3. VERIFIED DELIVERIES, EXEMPTIONS, WALLET & LEDGER TABLES ──────────────

CREATE TABLE IF NOT EXISTS public.rider_verified_deliveries (
  order_id         TEXT PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  minnit_id        TEXT NOT NULL REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  rider_profile_id TEXT NOT NULL REFERENCES public.rider_profiles(id) ON DELETE CASCADE,
  delivered_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ist_date         DATE NOT NULL,
  cycle_id         TEXT NULL REFERENCES public.reward_cycles(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rvd_minnit_date
  ON public.rider_verified_deliveries (minnit_id, ist_date);

CREATE INDEX IF NOT EXISTS idx_rvd_minnit_cycle
  ON public.rider_verified_deliveries (minnit_id, cycle_id);

CREATE INDEX IF NOT EXISTS idx_rvd_minnit_delivered
  ON public.rider_verified_deliveries (minnit_id, delivered_at DESC);

CREATE TABLE IF NOT EXISTS public.rider_streak_profiles (
  minnit_id       TEXT PRIMARY KEY REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  weekly_off_days INTEGER[] NOT NULL DEFAULT '{}'::integer[],
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rider_calendar_exemptions (
  id             TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  minnit_id      TEXT NULL REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  exemption_date DATE NOT NULL,
  exemption_type TEXT NOT NULL CHECK (exemption_type IN ('APPROVED_LEAVE', 'SCHEDULED_OFF', 'SYSTEM_OUTAGE', 'STORE_HOLIDAY')),
  reason         TEXT,
  approved_by    TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_rider_calendar_exemptions_unique
  ON public.rider_calendar_exemptions ((COALESCE(minnit_id, '__GLOBAL__')), exemption_date);

CREATE TABLE IF NOT EXISTS public.rider_reward_wallets (
  minnit_id       TEXT PRIMARY KEY REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  balance         INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  total_earned    INTEGER NOT NULL DEFAULT 0 CHECK (total_earned >= 0),
  total_withdrawn INTEGER NOT NULL DEFAULT 0 CHECK (total_withdrawn >= 0),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rider_reward_ledger (
  id              TEXT PRIMARY KEY DEFAULT ('RWD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  minnit_id       TEXT NOT NULL REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  reward_type     TEXT NOT NULL CHECK (reward_type IN ('DAILY_MISSION', 'STREAK_7_DAY', 'SPIN_WIN', 'MYSTERY_BOX', 'ADMIN_ADJUSTMENT')),
  amount          INTEGER NOT NULL CHECK (amount >= 0),
  status          TEXT NOT NULL DEFAULT 'CREDITED' CHECK (status IN ('CREDITED', 'PENDING_REVIEW', 'SETTLED', 'VOIDED')),
  reference_id    TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  title           TEXT NOT NULL,
  description     TEXT,
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reward_ledger_minnit_created
  ON public.rider_reward_ledger (minnit_id, created_at DESC);

-- ─── 4. FEATURE PROGRESS & CLAIM TABLES ──────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.rider_daily_mission_progress (
  id                   TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  minnit_id            TEXT NOT NULL REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  mission_date         DATE NOT NULL,
  target_deliveries    INTEGER NOT NULL DEFAULT 10,
  completed_deliveries INTEGER NOT NULL DEFAULT 0,
  reward_amount        INTEGER NOT NULL DEFAULT 60,
  status               TEXT NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS', 'UNLOCKED', 'CLAIMED')),
  eligible_order_ids   TEXT[] NOT NULL DEFAULT '{}'::text[],
  unlocked_at          TIMESTAMPTZ NULL,
  claimed_at           TIMESTAMPTZ NULL,
  ledger_id            TEXT NULL REFERENCES public.rider_reward_ledger(id) ON DELETE RESTRICT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (minnit_id, mission_date)
);

CREATE TABLE IF NOT EXISTS public.rider_daily_mission_claims (
  id                   TEXT PRIMARY KEY DEFAULT ('DM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  minnit_id            TEXT NOT NULL REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  mission_date         DATE NOT NULL,
  deliveries_completed INTEGER NOT NULL,
  eligible_order_ids   TEXT[] NOT NULL,
  reward_amount        INTEGER NOT NULL,
  ledger_id            TEXT NOT NULL REFERENCES public.rider_reward_ledger(id) ON DELETE RESTRICT,
  claimed_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (minnit_id, mission_date)
);

CREATE TABLE IF NOT EXISTS public.rider_streak_state (
  minnit_id               TEXT PRIMARY KEY REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  current_streak_days     INTEGER NOT NULL DEFAULT 0,
  streak_start_date       DATE NULL,
  last_active_date        DATE NULL,
  active_dates            DATE[] NOT NULL DEFAULT '{}'::date[],
  current_cycle_number    INTEGER NOT NULL DEFAULT 1,
  total_streaks_completed INTEGER NOT NULL DEFAULT 0,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rider_streak_claims (
  id                  TEXT PRIMARY KEY DEFAULT ('STK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  minnit_id           TEXT NOT NULL REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  streak_cycle_number INTEGER NOT NULL,
  streak_start_date   DATE NOT NULL,
  streak_end_date     DATE NOT NULL,
  active_dates        DATE[] NOT NULL,
  reward_amount       INTEGER NOT NULL DEFAULT 40,
  status              TEXT NOT NULL DEFAULT 'UNLOCKED' CHECK (status IN ('UNLOCKED', 'CLAIMED')),
  ledger_id           TEXT NULL REFERENCES public.rider_reward_ledger(id) ON DELETE RESTRICT,
  unlocked_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  claimed_at          TIMESTAMPTZ NULL,
  UNIQUE (minnit_id, streak_cycle_number)
);

CREATE INDEX IF NOT EXISTS idx_rider_streak_claims_minnit
  ON public.rider_streak_claims (minnit_id, status, streak_cycle_number DESC);

CREATE TABLE IF NOT EXISTS public.rider_spin_entitlements (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  minnit_id       TEXT NOT NULL REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  source          TEXT NOT NULL CHECK (source IN ('ADMIN_MILESTONE', 'ADMIN_GRANT', 'CAMPAIGN')),
  milestone_key   TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'CONSUMED', 'EXPIRED')),
  granted_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  consumed_at     TIMESTAMPTZ NULL,
  spin_history_id TEXT NULL,
  UNIQUE (minnit_id, milestone_key)
);

CREATE INDEX IF NOT EXISTS idx_spin_entitlements_minnit_status
  ON public.rider_spin_entitlements (minnit_id, status, granted_at);

CREATE TABLE IF NOT EXISTS public.rider_spin_history (
  id             TEXT PRIMARY KEY DEFAULT ('SPN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  minnit_id      TEXT NOT NULL REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  entitlement_id TEXT NOT NULL UNIQUE REFERENCES public.rider_spin_entitlements(id) ON DELETE RESTRICT,
  slot_id        TEXT NOT NULL REFERENCES public.reward_spin_slots(id) ON DELETE RESTRICT,
  slot_index     INTEGER NOT NULL,
  prize_label    TEXT NOT NULL,
  prize_amount   INTEGER NOT NULL CHECK (prize_amount >= 0 AND prize_amount <= 60),
  is_win         BOOLEAN NOT NULL,
  ledger_id      TEXT NULL REFERENCES public.rider_reward_ledger(id) ON DELETE RESTRICT,
  spun_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spin_history_minnit_spun
  ON public.rider_spin_history (minnit_id, spun_at DESC);

CREATE TABLE IF NOT EXISTS public.rider_cycle_progress (
  id                   TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  minnit_id            TEXT NOT NULL REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  cycle_id             TEXT NOT NULL REFERENCES public.reward_cycles(id) ON DELETE RESTRICT,
  target_deliveries    INTEGER NOT NULL DEFAULT 40,
  completed_deliveries INTEGER NOT NULL DEFAULT 0,
  status               TEXT NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS', 'UNLOCKED', 'CLAIMED')),
  unlocked_at          TIMESTAMPTZ NULL,
  claimed_at           TIMESTAMPTZ NULL,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (minnit_id, cycle_id)
);

CREATE TABLE IF NOT EXISTS public.rider_mystery_box_claims (
  id                  TEXT PRIMARY KEY DEFAULT ('BOX-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  minnit_id           TEXT NOT NULL REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  cycle_id            TEXT NOT NULL REFERENCES public.reward_cycles(id) ON DELETE RESTRICT,
  deliveries_at_claim INTEGER NOT NULL,
  prize_id            TEXT NOT NULL REFERENCES public.reward_mystery_box_prizes(id) ON DELETE RESTRICT,
  prize_amount        INTEGER NOT NULL CHECK (prize_amount > 0 AND prize_amount <= 150),
  ledger_id           TEXT NOT NULL REFERENCES public.rider_reward_ledger(id) ON DELETE RESTRICT,
  claimed_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (minnit_id, cycle_id)
);

CREATE INDEX IF NOT EXISTS idx_mystery_claims_minnit
  ON public.rider_mystery_box_claims (minnit_id, claimed_at DESC);

CREATE TABLE IF NOT EXISTS public.rider_level_progress (
  minnit_id           TEXT PRIMARY KEY REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  lifetime_deliveries INTEGER NOT NULL DEFAULT 0 CHECK (lifetime_deliveries >= 0),
  current_level_key   TEXT NOT NULL REFERENCES public.reward_level_config(level_key) ON DELETE RESTRICT,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rider_level_events (
  id                     TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  minnit_id              TEXT NOT NULL REFERENCES public.rider_profiles(minnit_id) ON UPDATE CASCADE ON DELETE CASCADE,
  level_key              TEXT NOT NULL REFERENCES public.reward_level_config(level_key) ON DELETE RESTRICT,
  level_name             TEXT NOT NULL,
  achieved_at_deliveries INTEGER NOT NULL,
  celebrated_at          TIMESTAMPTZ NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (minnit_id, level_key)
);

-- ─── 5. ROW LEVEL SECURITY (LOCKED DOWN BY DEFAULT) ──────────────────────────
-- Riders authenticate via MPIN + rider_device_sessions.session_token and interact
-- strictly through SECURITY DEFINER RPCs that validate session ownership.
-- Direct anon/authenticated table access is blocked to prevent cross-rider reads
-- or client-side tampering with balances, spin outcomes, or config.

ALTER TABLE public.reward_cycles                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_daily_mission_config  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_streak_config         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_spin_config           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_spin_slots            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_mystery_box_prizes    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_level_config          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_verified_deliveries    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_streak_profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_calendar_exemptions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_reward_wallets         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_reward_ledger          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_daily_mission_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_daily_mission_claims   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_streak_state           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_streak_claims          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_spin_entitlements      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_spin_history           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_cycle_progress         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_mystery_box_claims     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_level_progress         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_level_events           ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  public.reward_cycles,
  public.reward_daily_mission_config,
  public.reward_streak_config,
  public.reward_spin_config,
  public.reward_spin_slots,
  public.reward_mystery_box_prizes,
  public.reward_level_config,
  public.rider_verified_deliveries,
  public.rider_streak_profiles,
  public.rider_calendar_exemptions,
  public.rider_reward_wallets,
  public.rider_reward_ledger,
  public.rider_daily_mission_progress,
  public.rider_daily_mission_claims,
  public.rider_streak_state,
  public.rider_streak_claims,
  public.rider_spin_entitlements,
  public.rider_spin_history,
  public.rider_cycle_progress,
  public.rider_mystery_box_claims,
  public.rider_level_progress,
  public.rider_level_events
FROM PUBLIC, anon, authenticated;

-- ─── 6. INTERNAL HELPER FUNCTIONS ────────────────────────────────────────────

-- 6.1 Cryptographically strong random float in [0, 1) using Postgres CSPRNG
CREATE OR REPLACE FUNCTION public._rewards_csprng_unit()
RETURNS NUMERIC
LANGUAGE sql
VOLATILE
SET search_path = public, pg_temp
AS $$
  SELECT (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))::bit(48)::bigint::numeric) / 281474976710656.0;
$$;

-- 6.2 Resolve an approved rider's canonical minnit_id from id, minnit_id, or phone
CREATE OR REPLACE FUNCTION public._rewards_resolve_rider(p_identifier TEXT)
RETURNS TABLE(profile_id TEXT, minnit_id TEXT, phone TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT rp.id, rp.minnit_id, rp.phone
  FROM public.rider_profiles rp
  WHERE rp.minnit_id IS NOT NULL
    AND (COALESCE(rp.verification_status, 'PENDING') = 'APPROVED' OR COALESCE(rp.is_verified, false) = true)
    AND (rp.id = p_identifier OR rp.minnit_id = p_identifier OR rp.phone = p_identifier)
  LIMIT 1;
$$;

-- 6.3 Authenticate rider session via Minnit_ID + active rider_device_sessions token
CREATE OR REPLACE FUNCTION public._rewards_verify_session(
  p_minnit_id TEXT,
  p_session_token TEXT
)
RETURNS TABLE(profile_id TEXT, minnit_id TEXT, rider_name TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean_id TEXT := NULLIF(UPPER(TRIM(p_minnit_id)), '');
  v_token    TEXT := NULLIF(TRIM(p_session_token), '');
BEGIN
  IF v_clean_id IS NULL OR v_token IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT rp.id, rp.minnit_id, rp.name
  FROM public.rider_device_sessions rds
  JOIN public.rider_profiles rp ON rp.id = rds.rider_id
  WHERE rds.session_token = v_token
    AND rds.is_active = true
    AND UPPER(rp.minnit_id) = v_clean_id
    AND (COALESCE(rp.verification_status, 'PENDING') = 'APPROVED' OR COALESCE(rp.is_verified, false) = true)
  LIMIT 1;
END;
$$;

-- 6.4 Ensure wallet row exists
CREATE OR REPLACE FUNCTION public._rewards_ensure_wallet(p_minnit_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.rider_reward_wallets (minnit_id, balance, total_earned, total_withdrawn)
  VALUES (p_minnit_id, 0, 0, 0)
  ON CONFLICT (minnit_id) DO NOTHING;
END;
$$;

-- 6.5 Atomic, idempotent wallet credit
CREATE OR REPLACE FUNCTION public._rewards_credit_wallet(
  p_minnit_id TEXT,
  p_reward_type TEXT,
  p_amount INTEGER,
  p_reference_id TEXT,
  p_idempotency_key TEXT,
  p_title TEXT,
  p_description TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing_id TEXT;
  v_ledger_id   TEXT;
BEGIN
  IF p_amount < 0 THEN
    RAISE EXCEPTION 'Reward amount cannot be negative';
  END IF;

  PERFORM public._rewards_ensure_wallet(p_minnit_id);

  SELECT id INTO v_existing_id
  FROM public.rider_reward_ledger
  WHERE idempotency_key = p_idempotency_key
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    RETURN v_existing_id;
  END IF;

  INSERT INTO public.rider_reward_ledger (
    minnit_id, reward_type, amount, status, reference_id, idempotency_key, title, description, metadata
  ) VALUES (
    p_minnit_id, p_reward_type, p_amount, 'CREDITED', p_reference_id, p_idempotency_key, p_title, p_description, COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING id INTO v_ledger_id;

  IF p_amount > 0 THEN
    UPDATE public.rider_reward_wallets
    SET balance      = balance + p_amount,
        total_earned = total_earned + p_amount,
        updated_at   = NOW()
    WHERE minnit_id = p_minnit_id;
  END IF;

  RETURN v_ledger_id;
END;
$$;

-- 6.6 Recalculate Daily Mission progress for a rider & IST date
CREATE OR REPLACE FUNCTION public._rewards_recalculate_daily_mission(
  p_minnit_id TEXT,
  p_ist_date DATE DEFAULT ((NOW() AT TIME ZONE 'Asia/Kolkata')::date)
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg          RECORD;
  v_count        INTEGER;
  v_order_ids    TEXT[];
  v_existing     RECORD;
  v_next_status  TEXT;
BEGIN
  SELECT target_deliveries, reward_amount, is_active INTO v_cfg
  FROM public.reward_daily_mission_config
  WHERE id = 'default'
  LIMIT 1;

  IF NOT FOUND OR NOT v_cfg.is_active THEN
    RETURN;
  END IF;

  SELECT
    COUNT(*)::INTEGER,
    COALESCE(ARRAY_AGG(order_id ORDER BY delivered_at ASC), '{}'::text[])
  INTO v_count, v_order_ids
  FROM public.rider_verified_deliveries
  WHERE minnit_id = p_minnit_id
    AND ist_date = p_ist_date;

  SELECT * INTO v_existing
  FROM public.rider_daily_mission_progress
  WHERE minnit_id = p_minnit_id
    AND mission_date = p_ist_date
  FOR UPDATE;

  IF NOT FOUND THEN
    v_next_status := CASE WHEN v_count >= v_cfg.target_deliveries THEN 'UNLOCKED' ELSE 'IN_PROGRESS' END;
    INSERT INTO public.rider_daily_mission_progress (
      minnit_id, mission_date, target_deliveries, completed_deliveries, reward_amount, status, eligible_order_ids, unlocked_at
    ) VALUES (
      p_minnit_id, p_ist_date, v_cfg.target_deliveries, v_count, v_cfg.reward_amount, v_next_status, v_order_ids,
      CASE WHEN v_next_status = 'UNLOCKED' THEN NOW() ELSE NULL END
    );
  ELSE
    -- Preserve CLAIMED state and locked claim snapshot once claimed
    IF v_existing.status = 'CLAIMED' THEN
      UPDATE public.rider_daily_mission_progress
      SET completed_deliveries = v_count,
          eligible_order_ids   = v_order_ids,
          updated_at           = NOW()
      WHERE id = v_existing.id;
    ELSE
      v_next_status := CASE WHEN v_count >= v_existing.target_deliveries THEN 'UNLOCKED' ELSE 'IN_PROGRESS' END;
      UPDATE public.rider_daily_mission_progress
      SET completed_deliveries = v_count,
          eligible_order_ids   = v_order_ids,
          status               = v_next_status,
          unlocked_at          = CASE WHEN v_next_status = 'UNLOCKED' THEN COALESCE(v_existing.unlocked_at, NOW()) ELSE NULL END,
          updated_at           = NOW()
      WHERE id = v_existing.id;
    END IF;
  END IF;
END;
$$;

-- 6.7 Check whether a calendar date is an eligible working day for a rider
CREATE OR REPLACE FUNCTION public._rewards_is_eligible_working_day(
  p_minnit_id TEXT,
  p_date DATE
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_global_off INTEGER[];
  v_rider_off  INTEGER[];
  v_dow        INTEGER := EXTRACT(DOW FROM p_date)::INTEGER;
  v_exempt     BOOLEAN := false;
BEGIN
  SELECT default_weekly_off_dow INTO v_global_off
  FROM public.reward_streak_config
  WHERE id = 'default';

  SELECT weekly_off_days INTO v_rider_off
  FROM public.rider_streak_profiles
  WHERE minnit_id = p_minnit_id;

  IF v_dow = ANY(COALESCE(v_rider_off, v_global_off, '{}'::integer[])) THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.rider_calendar_exemptions e
    WHERE e.exemption_date = p_date
      AND (e.minnit_id IS NULL OR e.minnit_id = p_minnit_id)
      AND e.exemption_type IN ('APPROVED_LEAVE', 'SCHEDULED_OFF', 'SYSTEM_OUTAGE', 'STORE_HOLIDAY')
  ) INTO v_exempt;

  RETURN NOT v_exempt;
END;
$$;

-- 6.8 Recalculate 7-Day Active Streak state & unlock streak claims
CREATE OR REPLACE FUNCTION public._rewards_recalculate_streak(
  p_minnit_id TEXT,
  p_as_of_date DATE DEFAULT ((NOW() AT TIME ZONE 'Asia/Kolkata')::date)
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg                 RECORD;
  v_last_streak_end     DATE;
  v_cycle_num           INTEGER;
  v_total_completed     INTEGER;
  v_start_scan          DATE;
  v_d                   DATE;
  v_day_deliveries      INTEGER;
  v_is_working_day      BOOLEAN;
  v_active_dates        DATE[] := '{}'::date[];
  v_streak_start        DATE := NULL;
  v_last_active         DATE := NULL;
  v_completed_end       DATE;
BEGIN
  SELECT required_active_days, min_deliveries_per_day, reward_amount, is_active
  INTO v_cfg
  FROM public.reward_streak_config
  WHERE id = 'default'
  LIMIT 1;

  IF NOT FOUND OR NOT v_cfg.is_active THEN
    RETURN;
  END IF;

  -- Lock/ensure streak state row
  INSERT INTO public.rider_streak_state (minnit_id)
  VALUES (p_minnit_id)
  ON CONFLICT (minnit_id) DO NOTHING;

  PERFORM 1 FROM public.rider_streak_state WHERE minnit_id = p_minnit_id FOR UPDATE;

  -- Find end date of the most recent completed (unlocked or claimed) streak
  SELECT COALESCE(MAX(streak_end_date), DATE '1970-01-01'), COUNT(*)::INTEGER
  INTO v_last_streak_end, v_total_completed
  FROM public.rider_streak_claims
  WHERE minnit_id = p_minnit_id;

  v_cycle_num := v_total_completed + 1;

  -- Earliest relevant active date strictly after last completed streak
  SELECT MIN(ist_date) INTO v_start_scan
  FROM public.rider_verified_deliveries
  WHERE minnit_id = p_minnit_id
    AND ist_date > v_last_streak_end
    AND ist_date <= p_as_of_date;

  IF v_start_scan IS NOT NULL THEN
    v_d := v_start_scan;
    WHILE v_d <= p_as_of_date LOOP
      SELECT COUNT(*)::INTEGER INTO v_day_deliveries
      FROM public.rider_verified_deliveries
      WHERE minnit_id = p_minnit_id
        AND ist_date = v_d;

      IF v_day_deliveries >= v_cfg.min_deliveries_per_day THEN
        IF v_streak_start IS NULL THEN
          v_streak_start := v_d;
        END IF;
        v_last_active := v_d;
        v_active_dates := array_append(v_active_dates, v_d);

        -- Check if rider just reached required_active_days (e.g. 7)
        IF array_length(v_active_dates, 1) >= v_cfg.required_active_days THEN
          v_completed_end := v_d;

          INSERT INTO public.rider_streak_claims (
            minnit_id, streak_cycle_number, streak_start_date, streak_end_date, active_dates, reward_amount, status
          ) VALUES (
            p_minnit_id, v_cycle_num, v_streak_start, v_completed_end, v_active_dates, v_cfg.reward_amount, 'UNLOCKED'
          )
          ON CONFLICT (minnit_id, streak_cycle_number) DO NOTHING;

          v_total_completed := v_total_completed + 1;
          v_cycle_num := v_cycle_num + 1;
          v_active_dates := '{}'::date[];
          v_streak_start := NULL;
          v_last_active := NULL;
        END IF;
      ELSE
        -- Missed day: only breaks streak if v_d < today (today isn't over yet!) AND v_d is an eligible working day
        IF v_d < p_as_of_date AND v_streak_start IS NOT NULL THEN
          v_is_working_day := public._rewards_is_eligible_working_day(p_minnit_id, v_d);
          IF v_is_working_day THEN
            v_active_dates := '{}'::date[];
            v_streak_start := NULL;
            v_last_active := NULL;
          END IF;
        END IF;
      END IF;

      v_d := v_d + 1;
    END LOOP;
  END IF;

  UPDATE public.rider_streak_state
  SET current_streak_days     = COALESCE(array_length(v_active_dates, 1), 0),
      streak_start_date       = v_streak_start,
      last_active_date        = v_last_active,
      active_dates            = v_active_dates,
      current_cycle_number    = v_cycle_num,
      total_streaks_completed = v_total_completed,
      updated_at              = NOW()
  WHERE minnit_id = p_minnit_id;
END;
$$;

-- 6.9 Recalculate Cycle Progress (Mystery Box)
CREATE OR REPLACE FUNCTION public._rewards_recalculate_cycle_progress(p_minnit_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cycle       RECORD;
  v_count       INTEGER;
  v_existing    RECORD;
  v_next_status TEXT;
BEGIN
  SELECT * INTO v_cycle
  FROM public.reward_cycles
  WHERE is_active = true
  ORDER BY cycle_start DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Backfill cycle_id for verified deliveries falling in this cycle window
  UPDATE public.rider_verified_deliveries
  SET cycle_id = v_cycle.id
  WHERE minnit_id = p_minnit_id
    AND cycle_id IS NULL
    AND delivered_at >= v_cycle.cycle_start
    AND delivered_at <= v_cycle.cycle_end;

  SELECT COUNT(*)::INTEGER INTO v_count
  FROM public.rider_verified_deliveries
  WHERE minnit_id = p_minnit_id
    AND delivered_at >= v_cycle.cycle_start
    AND delivered_at <= v_cycle.cycle_end;

  SELECT * INTO v_existing
  FROM public.rider_cycle_progress
  WHERE minnit_id = p_minnit_id
    AND cycle_id = v_cycle.id
  FOR UPDATE;

  IF NOT FOUND THEN
    v_next_status := CASE WHEN v_count >= v_cycle.mystery_box_target THEN 'UNLOCKED' ELSE 'IN_PROGRESS' END;
    INSERT INTO public.rider_cycle_progress (
      minnit_id, cycle_id, target_deliveries, completed_deliveries, status, unlocked_at
    ) VALUES (
      p_minnit_id, v_cycle.id, v_cycle.mystery_box_target, v_count, v_next_status,
      CASE WHEN v_next_status = 'UNLOCKED' THEN NOW() ELSE NULL END
    );
  ELSE
    IF v_existing.status = 'CLAIMED' THEN
      UPDATE public.rider_cycle_progress
      SET completed_deliveries = v_count,
          updated_at           = NOW()
      WHERE id = v_existing.id;
    ELSE
      v_next_status := CASE WHEN v_count >= v_existing.target_deliveries THEN 'UNLOCKED' ELSE 'IN_PROGRESS' END;
      UPDATE public.rider_cycle_progress
      SET completed_deliveries = v_count,
          status               = v_next_status,
          unlocked_at          = CASE WHEN v_next_status = 'UNLOCKED' THEN COALESCE(v_existing.unlocked_at, NOW()) ELSE NULL END,
          updated_at           = NOW()
      WHERE id = v_existing.id;
    END IF;
  END IF;
END;
$$;

-- 6.10 Evaluate Configurable Spin Entitlements (only when admin enables approved threshold)
CREATE OR REPLACE FUNCTION public._rewards_evaluate_spin_entitlements(p_minnit_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg         RECORD;
  v_deliveries  INTEGER := 0;
  v_scope_key   TEXT;
  v_cycle_id    TEXT;
  v_earned_cnt  INTEGER;
  v_idx         INTEGER;
BEGIN
  SELECT * INTO v_cfg
  FROM public.reward_spin_config
  WHERE id = 'default'
  LIMIT 1;

  IF NOT FOUND OR NOT v_cfg.is_active OR NOT v_cfg.auto_unlock_enabled OR v_cfg.milestone_deliveries IS NULL THEN
    RETURN;
  END IF;

  IF v_cfg.milestone_scope = 'DAILY' THEN
    v_scope_key := 'DAILY:' || ((NOW() AT TIME ZONE 'Asia/Kolkata')::date)::text;
    SELECT COUNT(*)::INTEGER INTO v_deliveries
    FROM public.rider_verified_deliveries
    WHERE minnit_id = p_minnit_id
      AND ist_date = (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
  ELSIF v_cfg.milestone_scope = 'CYCLE' THEN
    SELECT id INTO v_cycle_id FROM public.reward_cycles WHERE is_active = true LIMIT 1;
    IF v_cycle_id IS NULL THEN
      RETURN;
    END IF;
    v_scope_key := 'CYCLE:' || v_cycle_id;
    SELECT COALESCE(completed_deliveries, 0) INTO v_deliveries
    FROM public.rider_cycle_progress
    WHERE minnit_id = p_minnit_id AND cycle_id = v_cycle_id;
  ELSE
    v_scope_key := 'LIFETIME';
    SELECT COUNT(*)::INTEGER INTO v_deliveries
    FROM public.rider_verified_deliveries
    WHERE minnit_id = p_minnit_id;
  END IF;

  v_earned_cnt := FLOOR(v_deliveries::NUMERIC / v_cfg.milestone_deliveries)::INTEGER;
  IF v_earned_cnt <= 0 THEN
    RETURN;
  END IF;

  FOR v_idx IN 1..v_earned_cnt LOOP
    INSERT INTO public.rider_spin_entitlements (minnit_id, source, milestone_key, status)
    VALUES (
      p_minnit_id,
      'ADMIN_MILESTONE',
      v_scope_key || ':M' || v_idx::text || ':' || v_cfg.milestone_deliveries::text,
      'AVAILABLE'
    )
    ON CONFLICT (minnit_id, milestone_key) DO NOTHING;
  END LOOP;
END;
$$;

-- 6.11 Recalculate Rider Level (Lifetime verified deliveries — never resets)
CREATE OR REPLACE FUNCTION public._rewards_recalculate_level(p_minnit_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_lifetime INTEGER;
  v_level    RECORD;
BEGIN
  SELECT COUNT(*)::INTEGER INTO v_lifetime
  FROM public.rider_verified_deliveries
  WHERE minnit_id = p_minnit_id;

  SELECT * INTO v_level
  FROM public.reward_level_config
  WHERE is_active = true
    AND v_lifetime >= min_deliveries
    AND (max_deliveries IS NULL OR v_lifetime <= max_deliveries)
  ORDER BY tier_order DESC
  LIMIT 1;

  IF NOT FOUND THEN
    SELECT * INTO v_level
    FROM public.reward_level_config
    WHERE is_active = true
    ORDER BY tier_order ASC
    LIMIT 1;
  END IF;

  INSERT INTO public.rider_level_progress (minnit_id, lifetime_deliveries, current_level_key, updated_at)
  VALUES (p_minnit_id, v_lifetime, v_level.level_key, NOW())
  ON CONFLICT (minnit_id) DO UPDATE
  SET lifetime_deliveries = EXCLUDED.lifetime_deliveries,
      current_level_key   = EXCLUDED.current_level_key,
      updated_at          = NOW();

  -- Record milestone event once per level; initial tier (min_deliveries = 0) starts celebrated
  INSERT INTO public.rider_level_events (minnit_id, level_key, level_name, achieved_at_deliveries, celebrated_at)
  VALUES (
    p_minnit_id,
    v_level.level_key,
    v_level.level_name,
    v_lifetime,
    CASE WHEN v_level.min_deliveries = 0 THEN NOW() ELSE NULL END
  )
  ON CONFLICT (minnit_id, level_key) DO NOTHING;

  -- Keep rider_profiles.total_deliveries aligned with verified deliveries
  UPDATE public.rider_profiles
  SET total_deliveries = v_lifetime
  WHERE minnit_id = p_minnit_id
    AND total_deliveries IS DISTINCT FROM v_lifetime;
END;
$$;

-- 6.12 Unified sync entry point for a rider
CREATE OR REPLACE FUNCTION public._rewards_sync_all_for_rider(
  p_minnit_id TEXT,
  p_ist_date DATE DEFAULT ((NOW() AT TIME ZONE 'Asia/Kolkata')::date)
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public._rewards_ensure_wallet(p_minnit_id);
  PERFORM public._rewards_recalculate_daily_mission(p_minnit_id, p_ist_date);
  PERFORM public._rewards_recalculate_streak(p_minnit_id, (NOW() AT TIME ZONE 'Asia/Kolkata')::date);
  PERFORM public._rewards_recalculate_cycle_progress(p_minnit_id);
  PERFORM public._rewards_evaluate_spin_entitlements(p_minnit_id);
  PERFORM public._rewards_recalculate_level(p_minnit_id);
END;
$$;

-- ─── 7. ORDER COMPLETION TRIGGER (VERIFIED DELIVERY -> REWARDS) ──────────────

CREATE OR REPLACE FUNCTION public.trg_sync_verified_delivery_to_rewards()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rider        RECORD;
  v_delivered_at TIMESTAMPTZ;
  v_ist_date     DATE;
  v_cycle_id     TEXT;
  v_inserted     BOOLEAN := false;
BEGIN
  -- Only verified, successfully delivered orders count. Cancelled/rejected/failed never count.
  IF UPPER(COALESCE(NEW.status, '')) NOT IN ('DELIVERED', 'COMPLETED') THEN
    RETURN NEW;
  END IF;

  IF NEW.rider_id IS NULL OR TRIM(NEW.rider_id) = '' THEN
    RETURN NEW;
  END IF;

  SELECT profile_id, minnit_id INTO v_rider
  FROM public._rewards_resolve_rider(NEW.rider_id)
  LIMIT 1;

  IF v_rider.minnit_id IS NULL THEN
    RETURN NEW;
  END IF;

  v_delivered_at := COALESCE(NEW.updated_at, NEW.created_at, NOW());
  v_ist_date     := (v_delivered_at AT TIME ZONE 'Asia/Kolkata')::date;

  SELECT id INTO v_cycle_id
  FROM public.reward_cycles
  WHERE is_active = true
    AND v_delivered_at >= cycle_start
    AND v_delivered_at <= cycle_end
  ORDER BY cycle_start DESC
  LIMIT 1;

  -- Idempotent insert: PK on order_id ensures one completed order counts at most once
  INSERT INTO public.rider_verified_deliveries (
    order_id, minnit_id, rider_profile_id, delivered_at, ist_date, cycle_id
  ) VALUES (
    NEW.id, v_rider.minnit_id, v_rider.profile_id, v_delivered_at, v_ist_date, v_cycle_id
  )
  ON CONFLICT (order_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  IF v_inserted THEN
    PERFORM public._rewards_sync_all_for_rider(v_rider.minnit_id, v_ist_date);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_verified_delivery_rewards ON public.orders;
CREATE TRIGGER trg_orders_verified_delivery_rewards
AFTER INSERT OR UPDATE OF status, rider_id ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.trg_sync_verified_delivery_to_rewards();

-- ─── 8. BACKFILL EXISTING VERIFIED DELIVERED ORDERS & RIDER PROFILES ──────────

INSERT INTO public.rider_verified_deliveries (order_id, minnit_id, rider_profile_id, delivered_at, ist_date, cycle_id)
SELECT
  o.id,
  rp.minnit_id,
  rp.id,
  COALESCE(o.updated_at, o.created_at, NOW()) AS delivered_at,
  (COALESCE(o.updated_at, o.created_at, NOW()) AT TIME ZONE 'Asia/Kolkata')::date AS ist_date,
  (
    SELECT rc.id FROM public.reward_cycles rc
    WHERE rc.is_active = true
      AND COALESCE(o.updated_at, o.created_at, NOW()) >= rc.cycle_start
      AND COALESCE(o.updated_at, o.created_at, NOW()) <= rc.cycle_end
    LIMIT 1
  ) AS cycle_id
FROM public.orders o
JOIN public.rider_profiles rp
  ON (rp.id = o.rider_id OR rp.minnit_id = o.rider_id OR rp.phone = o.rider_id)
WHERE UPPER(o.status) IN ('DELIVERED', 'COMPLETED')
  AND rp.minnit_id IS NOT NULL
  AND (COALESCE(rp.verification_status, 'PENDING') = 'APPROVED' OR COALESCE(rp.is_verified, false) = true)
ON CONFLICT (order_id) DO NOTHING;

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT minnit_id
    FROM public.rider_profiles
    WHERE minnit_id IS NOT NULL
      AND (COALESCE(verification_status, 'PENDING') = 'APPROVED' OR COALESCE(is_verified, false) = true)
  LOOP
    PERFORM public._rewards_sync_all_for_rider(r.minnit_id, (NOW() AT TIME ZONE 'Asia/Kolkata')::date);
  END LOOP;
END $$;

-- ─── 9. RIDER-FACING ATOMIC RPC FUNCTIONS ─────────────────────────────────────

-- 9.1 Get authenticated rider's complete reward dashboard
CREATE OR REPLACE FUNCTION public.get_rider_rewards_dashboard(
  p_minnit_id TEXT,
  p_session_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth            RECORD;
  v_today_ist       DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
  v_wallet          RECORD;
  v_daily_cfg       RECORD;
  v_daily           RECORD;
  v_streak_cfg      RECORD;
  v_streak          RECORD;
  v_unlock_streak   RECORD;
  v_cycle           RECORD;
  v_cycle_prog      RECORD;
  v_spin_cfg        RECORD;
  v_available_spins INTEGER;
  v_spin_slots      JSONB;
  v_spin_history    JSONB;
  v_levels          JSONB;
  v_level_prog      RECORD;
  v_current_level   RECORD;
  v_next_level      RECORD;
  v_pending_lvl_evt RECORD;
  v_box_prizes      JSONB;
  v_box_claim       RECORD;
  v_ledger          JSONB;
BEGIN
  SELECT * INTO v_auth FROM public._rewards_verify_session(p_minnit_id, p_session_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  -- Sync counters lazily so midnight rollover & streak checks are always fresh
  PERFORM public._rewards_sync_all_for_rider(v_auth.minnit_id, v_today_ist);

  SELECT * INTO v_wallet FROM public.rider_reward_wallets WHERE minnit_id = v_auth.minnit_id;

  -- Daily Mission
  SELECT * INTO v_daily_cfg FROM public.reward_daily_mission_config WHERE id = 'default';
  SELECT * INTO v_daily
  FROM public.rider_daily_mission_progress
  WHERE minnit_id = v_auth.minnit_id AND mission_date = v_today_ist;

  -- Streak
  SELECT * INTO v_streak_cfg FROM public.reward_streak_config WHERE id = 'default';
  SELECT * INTO v_streak FROM public.rider_streak_state WHERE minnit_id = v_auth.minnit_id;
  SELECT * INTO v_unlock_streak
  FROM public.rider_streak_claims
  WHERE minnit_id = v_auth.minnit_id AND status = 'UNLOCKED'
  ORDER BY streak_cycle_number ASC
  LIMIT 1;

  -- Cycle & Mystery Box
  SELECT * INTO v_cycle FROM public.reward_cycles WHERE is_active = true ORDER BY cycle_start DESC LIMIT 1;
  IF v_cycle.id IS NOT NULL THEN
    SELECT * INTO v_cycle_prog
    FROM public.rider_cycle_progress
    WHERE minnit_id = v_auth.minnit_id AND cycle_id = v_cycle.id;

    SELECT * INTO v_box_claim
    FROM public.rider_mystery_box_claims
    WHERE minnit_id = v_auth.minnit_id AND cycle_id = v_cycle.id;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id,
    'label', label,
    'prize_amount', prize_amount,
    'probability_pct', probability_pct
  ) ORDER BY sort_order ASC), '[]'::jsonb)
  INTO v_box_prizes
  FROM public.reward_mystery_box_prizes
  WHERE is_active = true;

  -- Spin & Win
  SELECT * INTO v_spin_cfg FROM public.reward_spin_config WHERE id = 'default';
  SELECT COUNT(*)::INTEGER INTO v_available_spins
  FROM public.rider_spin_entitlements
  WHERE minnit_id = v_auth.minnit_id AND status = 'AVAILABLE';

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id,
    'slot_index', slot_index,
    'label', label,
    'prize_amount', prize_amount,
    'is_win', is_win,
    'color_hex', color_hex,
    'text_color_hex', text_color_hex
  ) ORDER BY slot_index ASC), '[]'::jsonb)
  INTO v_spin_slots
  FROM public.reward_spin_slots
  WHERE is_active = true;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', h.id,
    'slot_index', h.slot_index,
    'prize_label', h.prize_label,
    'prize_amount', h.prize_amount,
    'is_win', h.is_win,
    'spun_at', h.spun_at
  ) ORDER BY h.spun_at DESC), '[]'::jsonb)
  INTO v_spin_history
  FROM (
    SELECT * FROM public.rider_spin_history
    WHERE minnit_id = v_auth.minnit_id
    ORDER BY spun_at DESC
    LIMIT 10
  ) h;

  -- Rider Levels
  SELECT * INTO v_level_prog FROM public.rider_level_progress WHERE minnit_id = v_auth.minnit_id;
  SELECT * INTO v_current_level FROM public.reward_level_config WHERE level_key = v_level_prog.current_level_key;
  SELECT * INTO v_next_level
  FROM public.reward_level_config
  WHERE is_active = true AND tier_order > v_current_level.tier_order
  ORDER BY tier_order ASC
  LIMIT 1;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'level_key', level_key,
    'level_name', level_name,
    'tier_order', tier_order,
    'min_deliveries', min_deliveries,
    'max_deliveries', max_deliveries,
    'badge_image_path', badge_image_path,
    'accent_color', accent_color
  ) ORDER BY tier_order ASC), '[]'::jsonb)
  INTO v_levels
  FROM public.reward_level_config
  WHERE is_active = true;

  SELECT * INTO v_pending_lvl_evt
  FROM public.rider_level_events
  WHERE minnit_id = v_auth.minnit_id AND celebrated_at IS NULL
  ORDER BY achieved_at_deliveries DESC
  LIMIT 1;

  -- Reward Ledger (latest 30)
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', l.id,
    'reward_type', l.reward_type,
    'amount', l.amount,
    'status', l.status,
    'reference_id', l.reference_id,
    'title', l.title,
    'description', l.description,
    'created_at', l.created_at
  ) ORDER BY l.created_at DESC), '[]'::jsonb)
  INTO v_ledger
  FROM (
    SELECT * FROM public.rider_reward_ledger
    WHERE minnit_id = v_auth.minnit_id
    ORDER BY created_at DESC
    LIMIT 30
  ) l;

  RETURN jsonb_build_object(
    'success', true,
    'minnit_id', v_auth.minnit_id,
    'rider_name', v_auth.rider_name,
    'server_ist_date', v_today_ist,
    'wallet', jsonb_build_object(
      'balance', COALESCE(v_wallet.balance, 0),
      'total_earned', COALESCE(v_wallet.total_earned, 0),
      'total_withdrawn', COALESCE(v_wallet.total_withdrawn, 0)
    ),
    'daily_mission', jsonb_build_object(
      'mission_date', v_today_ist,
      'target_deliveries', COALESCE(v_daily.target_deliveries, v_daily_cfg.target_deliveries, 10),
      'completed_deliveries', COALESCE(v_daily.completed_deliveries, 0),
      'reward_amount', COALESCE(v_daily.reward_amount, v_daily_cfg.reward_amount, 60),
      'status', COALESCE(v_daily.status, 'IN_PROGRESS'),
      'claimed_at', v_daily.claimed_at
    ),
    'streak', jsonb_build_object(
      'required_days', COALESCE(v_streak_cfg.required_active_days, 7),
      'reward_amount', COALESCE(v_streak_cfg.reward_amount, 40),
      'current_streak_days', COALESCE(v_streak.current_streak_days, 0),
      'active_dates', COALESCE(v_streak.active_dates, '{}'::date[]),
      'streak_start_date', v_streak.streak_start_date,
      'last_active_date', v_streak.last_active_date,
      'total_streaks_completed', COALESCE(v_streak.total_streaks_completed, 0),
      'eligibility_rule_notes', v_streak_cfg.eligibility_rule_notes,
      'claimable_streak', CASE WHEN v_unlock_streak.id IS NOT NULL THEN jsonb_build_object(
        'streak_cycle_number', v_unlock_streak.streak_cycle_number,
        'streak_start_date', v_unlock_streak.streak_start_date,
        'streak_end_date', v_unlock_streak.streak_end_date,
        'reward_amount', v_unlock_streak.reward_amount
      ) ELSE NULL END
    ),
    'spin_win', jsonb_build_object(
      'available_spins', v_available_spins,
      'max_prize_amount', COALESCE(v_spin_cfg.max_prize_amount, 60),
      'milestone_deliveries', v_spin_cfg.milestone_deliveries,
      'auto_unlock_enabled', COALESCE(v_spin_cfg.auto_unlock_enabled, false),
      'milestone_scope', COALESCE(v_spin_cfg.milestone_scope, 'CYCLE'),
      'slots', v_spin_slots,
      'recent_spins', v_spin_history
    ),
    'rider_level', jsonb_build_object(
      'lifetime_deliveries', COALESCE(v_level_prog.lifetime_deliveries, 0),
      'current_level', jsonb_build_object(
        'level_key', v_current_level.level_key,
        'level_name', v_current_level.level_name,
        'tier_order', v_current_level.tier_order,
        'min_deliveries', v_current_level.min_deliveries,
        'max_deliveries', v_current_level.max_deliveries,
        'badge_image_path', v_current_level.badge_image_path,
        'accent_color', v_current_level.accent_color
      ),
      'next_level', CASE WHEN v_next_level.level_key IS NOT NULL THEN jsonb_build_object(
        'level_key', v_next_level.level_key,
        'level_name', v_next_level.level_name,
        'min_deliveries', v_next_level.min_deliveries,
        'badge_image_path', v_next_level.badge_image_path,
        'deliveries_remaining', GREATEST(0, v_next_level.min_deliveries - COALESCE(v_level_prog.lifetime_deliveries, 0))
      ) ELSE NULL END,
      'all_levels', v_levels,
      'pending_level_up', CASE WHEN v_pending_lvl_evt.id IS NOT NULL THEN jsonb_build_object(
        'event_id', v_pending_lvl_evt.id,
        'level_key', v_pending_lvl_evt.level_key,
        'level_name', v_pending_lvl_evt.level_name,
        'achieved_at_deliveries', v_pending_lvl_evt.achieved_at_deliveries
      ) ELSE NULL END
    ),
    'mystery_box', jsonb_build_object(
      'cycle_id', v_cycle.id,
      'cycle_name', v_cycle.cycle_name,
      'cycle_start', v_cycle.cycle_start,
      'cycle_end', v_cycle.cycle_end,
      'target_deliveries', COALESCE(v_cycle_prog.target_deliveries, v_cycle.mystery_box_target, 40),
      'completed_deliveries', COALESCE(v_cycle_prog.completed_deliveries, 0),
      'max_prize', COALESCE(v_cycle.max_mystery_prize, 150),
      'status', COALESCE(v_cycle_prog.status, 'IN_PROGRESS'),
      'prizes', v_box_prizes,
      'last_claim', CASE WHEN v_box_claim.id IS NOT NULL THEN jsonb_build_object(
        'claim_id', v_box_claim.id,
        'prize_amount', v_box_claim.prize_amount,
        'claimed_at', v_box_claim.claimed_at
      ) ELSE NULL END
    ),
    'ledger', v_ledger
  );
END;
$$;

-- 9.2 Refresh progress explicitly (e.g. immediately after order completion)
CREATE OR REPLACE FUNCTION public.refresh_rider_rewards_progress(
  p_minnit_id TEXT,
  p_session_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN public.get_rider_rewards_dashboard(p_minnit_id, p_session_token);
END;
$$;

-- 9.3 Claim Daily Mission Reward (₹60 once per IST calendar day)
CREATE OR REPLACE FUNCTION public.claim_daily_mission_reward(
  p_minnit_id TEXT,
  p_session_token TEXT,
  p_mission_date DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth       RECORD;
  v_date       DATE := COALESCE(p_mission_date, (NOW() AT TIME ZONE 'Asia/Kolkata')::date);
  v_progress   RECORD;
  v_ledger_id  TEXT;
  v_claim_id   TEXT;
  v_wallet_bal INTEGER;
BEGIN
  SELECT * INTO v_auth FROM public._rewards_verify_session(p_minnit_id, p_session_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  -- Serialize per rider wallet & recalculate first
  PERFORM public._rewards_ensure_wallet(v_auth.minnit_id);
  PERFORM 1 FROM public.rider_reward_wallets WHERE minnit_id = v_auth.minnit_id FOR UPDATE;
  PERFORM public._rewards_recalculate_daily_mission(v_auth.minnit_id, v_date);

  SELECT * INTO v_progress
  FROM public.rider_daily_mission_progress
  WHERE minnit_id = v_auth.minnit_id
    AND mission_date = v_date
  FOR UPDATE;

  IF NOT FOUND OR v_progress.completed_deliveries < v_progress.target_deliveries THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'MISSION_NOT_COMPLETED',
      'completed_deliveries', COALESCE(v_progress.completed_deliveries, 0),
      'target_deliveries', COALESCE(v_progress.target_deliveries, 10)
    );
  END IF;

  IF v_progress.status = 'CLAIMED' OR v_progress.claimed_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'ALREADY_CLAIMED');
  END IF;

  v_claim_id := 'DM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

  v_ledger_id := public._rewards_credit_wallet(
    v_auth.minnit_id,
    'DAILY_MISSION',
    v_progress.reward_amount,
    v_claim_id,
    'DM:' || v_auth.minnit_id || ':' || v_date::text,
    'Daily Mission Completed (' || to_char(v_date, 'DD Mon YYYY') || ')',
    'Completed ' || v_progress.target_deliveries || ' verified deliveries in a day',
    jsonb_build_object('mission_date', v_date, 'order_ids', v_progress.eligible_order_ids)
  );

  INSERT INTO public.rider_daily_mission_claims (
    id, minnit_id, mission_date, deliveries_completed, eligible_order_ids, reward_amount, ledger_id
  ) VALUES (
    v_claim_id, v_auth.minnit_id, v_date, v_progress.completed_deliveries, v_progress.eligible_order_ids, v_progress.reward_amount, v_ledger_id
  );

  UPDATE public.rider_daily_mission_progress
  SET status     = 'CLAIMED',
      claimed_at = NOW(),
      ledger_id  = v_ledger_id,
      updated_at = NOW()
  WHERE id = v_progress.id;

  SELECT balance INTO v_wallet_bal FROM public.rider_reward_wallets WHERE minnit_id = v_auth.minnit_id;

  RETURN jsonb_build_object(
    'success', true,
    'claim_id', v_claim_id,
    'ledger_id', v_ledger_id,
    'reward_amount', v_progress.reward_amount,
    'wallet_balance', v_wallet_bal
  );
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('success', false, 'error', 'ALREADY_CLAIMED');
END;
$$;

-- 9.4 Claim Seven-Day Streak Reward (₹40 once per completed 7-day streak)
CREATE OR REPLACE FUNCTION public.claim_streak_reward(
  p_minnit_id TEXT,
  p_session_token TEXT,
  p_streak_cycle_number INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth       RECORD;
  v_claim      RECORD;
  v_ledger_id  TEXT;
  v_wallet_bal INTEGER;
BEGIN
  SELECT * INTO v_auth FROM public._rewards_verify_session(p_minnit_id, p_session_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  PERFORM public._rewards_ensure_wallet(v_auth.minnit_id);
  PERFORM 1 FROM public.rider_reward_wallets WHERE minnit_id = v_auth.minnit_id FOR UPDATE;
  PERFORM public._rewards_recalculate_streak(v_auth.minnit_id, (NOW() AT TIME ZONE 'Asia/Kolkata')::date);

  IF p_streak_cycle_number IS NOT NULL THEN
    SELECT * INTO v_claim
    FROM public.rider_streak_claims
    WHERE minnit_id = v_auth.minnit_id
      AND streak_cycle_number = p_streak_cycle_number
    FOR UPDATE;
  ELSE
    SELECT * INTO v_claim
    FROM public.rider_streak_claims
    WHERE minnit_id = v_auth.minnit_id
      AND status = 'UNLOCKED'
    ORDER BY streak_cycle_number ASC
    LIMIT 1
    FOR UPDATE;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'STREAK_NOT_UNLOCKED');
  END IF;

  IF v_claim.status = 'CLAIMED' OR v_claim.claimed_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'ALREADY_CLAIMED');
  END IF;

  v_ledger_id := public._rewards_credit_wallet(
    v_auth.minnit_id,
    'STREAK_7_DAY',
    v_claim.reward_amount,
    v_claim.id,
    'STK:' || v_auth.minnit_id || ':' || v_claim.streak_cycle_number::text,
    '7-Day Active Streak Bonus',
    '7 consecutive eligible active days (' || to_char(v_claim.streak_start_date, 'DD Mon') || ' – ' || to_char(v_claim.streak_end_date, 'DD Mon') || ')',
    jsonb_build_object('streak_cycle_number', v_claim.streak_cycle_number, 'active_dates', v_claim.active_dates)
  );

  UPDATE public.rider_streak_claims
  SET status     = 'CLAIMED',
      ledger_id  = v_ledger_id,
      claimed_at = NOW()
  WHERE id = v_claim.id;

  SELECT balance INTO v_wallet_bal FROM public.rider_reward_wallets WHERE minnit_id = v_auth.minnit_id;

  RETURN jsonb_build_object(
    'success', true,
    'claim_id', v_claim.id,
    'streak_cycle_number', v_claim.streak_cycle_number,
    'ledger_id', v_ledger_id,
    'reward_amount', v_claim.reward_amount,
    'wallet_balance', v_wallet_bal
  );
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('success', false, 'error', 'ALREADY_CLAIMED');
END;
$$;

-- 9.5 Execute Spin & Win atomically (server-side CSPRNG selection, single-use entitlement)
CREATE OR REPLACE FUNCTION public.execute_rider_spin(
  p_minnit_id TEXT,
  p_session_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth          RECORD;
  v_cfg           RECORD;
  v_entitlement   RECORD;
  v_total_weight  NUMERIC;
  v_roll          NUMERIC;
  v_cum_weight    NUMERIC := 0;
  v_slot          RECORD;
  v_chosen_slot   RECORD;
  v_prize_amount  INTEGER;
  v_spin_id       TEXT;
  v_ledger_id     TEXT := NULL;
  v_wallet_bal    INTEGER;
  v_remaining     INTEGER;
BEGIN
  SELECT * INTO v_auth FROM public._rewards_verify_session(p_minnit_id, p_session_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  -- Lock rider wallet first to serialize concurrent spin requests from the same rider
  PERFORM public._rewards_ensure_wallet(v_auth.minnit_id);
  PERFORM 1 FROM public.rider_reward_wallets WHERE minnit_id = v_auth.minnit_id FOR UPDATE;

  SELECT * INTO v_cfg FROM public.reward_spin_config WHERE id = 'default' LIMIT 1;
  IF NOT FOUND OR NOT v_cfg.is_active THEN
    RETURN jsonb_build_object('success', false, 'error', 'SPIN_DISABLED');
  END IF;

  SELECT * INTO v_entitlement
  FROM public.rider_spin_entitlements
  WHERE minnit_id = v_auth.minnit_id
    AND status = 'AVAILABLE'
  ORDER BY granted_at ASC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'NO_SPINS_AVAILABLE');
  END IF;

  SELECT SUM(weight) INTO v_total_weight
  FROM public.reward_spin_slots
  WHERE is_active = true;

  IF v_total_weight IS NULL OR v_total_weight <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'NO_SPIN_SLOTS_CONFIGURED');
  END IF;

  v_roll := public._rewards_csprng_unit() * v_total_weight;

  FOR v_slot IN
    SELECT * FROM public.reward_spin_slots
    WHERE is_active = true
    ORDER BY slot_index ASC
  LOOP
    v_cum_weight := v_cum_weight + v_slot.weight;
    v_chosen_slot := v_slot;
    EXIT WHEN v_roll < v_cum_weight;
  END LOOP;

  -- Enforce server-side ₹60 ceiling
  v_prize_amount := CASE
    WHEN v_chosen_slot.is_win THEN LEAST(v_chosen_slot.prize_amount, COALESCE(v_cfg.max_prize_amount, 60), 60)
    ELSE 0
  END;

  v_spin_id := 'SPN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

  IF v_chosen_slot.is_win AND v_prize_amount > 0 THEN
    v_ledger_id := public._rewards_credit_wallet(
      v_auth.minnit_id,
      'SPIN_WIN',
      v_prize_amount,
      v_spin_id,
      'SPN:' || v_entitlement.id,
      'Spin & Win Prize (' || v_chosen_slot.label || ')',
      'Won ₹' || v_prize_amount || ' on the Minnit Spin & Win wheel',
      jsonb_build_object('slot_id', v_chosen_slot.id, 'slot_index', v_chosen_slot.slot_index, 'entitlement_id', v_entitlement.id)
    );
  END IF;

  INSERT INTO public.rider_spin_history (
    id, minnit_id, entitlement_id, slot_id, slot_index, prize_label, prize_amount, is_win, ledger_id
  ) VALUES (
    v_spin_id, v_auth.minnit_id, v_entitlement.id, v_chosen_slot.id, v_chosen_slot.slot_index,
    v_chosen_slot.label, v_prize_amount, (v_chosen_slot.is_win AND v_prize_amount > 0), v_ledger_id
  );

  UPDATE public.rider_spin_entitlements
  SET status          = 'CONSUMED',
      consumed_at     = NOW(),
      spin_history_id = v_spin_id
  WHERE id = v_entitlement.id;

  SELECT balance INTO v_wallet_bal FROM public.rider_reward_wallets WHERE minnit_id = v_auth.minnit_id;
  SELECT COUNT(*)::INTEGER INTO v_remaining
  FROM public.rider_spin_entitlements
  WHERE minnit_id = v_auth.minnit_id AND status = 'AVAILABLE';

  RETURN jsonb_build_object(
    'success', true,
    'spin_id', v_spin_id,
    'slot_id', v_chosen_slot.id,
    'slot_index', v_chosen_slot.slot_index,
    'prize_label', v_chosen_slot.label,
    'prize_amount', v_prize_amount,
    'is_win', (v_chosen_slot.is_win AND v_prize_amount > 0),
    'ledger_id', v_ledger_id,
    'wallet_balance', v_wallet_bal,
    'remaining_spins', v_remaining
  );
END;
$$;

-- 9.6 Open Mystery Reward Box atomically (40 deliveries in active cycle, max ₹150)
CREATE OR REPLACE FUNCTION public.open_mystery_box(
  p_minnit_id TEXT,
  p_session_token TEXT,
  p_cycle_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth          RECORD;
  v_cycle         RECORD;
  v_progress      RECORD;
  v_total_prob    NUMERIC;
  v_roll          NUMERIC;
  v_cum_prob      NUMERIC := 0;
  v_prize         RECORD;
  v_chosen_prize  RECORD;
  v_prize_amount  INTEGER;
  v_claim_id      TEXT;
  v_ledger_id     TEXT;
  v_wallet_bal    INTEGER;
BEGIN
  SELECT * INTO v_auth FROM public._rewards_verify_session(p_minnit_id, p_session_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  PERFORM public._rewards_ensure_wallet(v_auth.minnit_id);
  PERFORM 1 FROM public.rider_reward_wallets WHERE minnit_id = v_auth.minnit_id FOR UPDATE;

  IF p_cycle_id IS NOT NULL THEN
    SELECT * INTO v_cycle FROM public.reward_cycles WHERE id = p_cycle_id LIMIT 1;
  ELSE
    SELECT * INTO v_cycle FROM public.reward_cycles WHERE is_active = true ORDER BY cycle_start DESC LIMIT 1;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'NO_ACTIVE_CYCLE');
  END IF;

  PERFORM public._rewards_recalculate_cycle_progress(v_auth.minnit_id);

  SELECT * INTO v_progress
  FROM public.rider_cycle_progress
  WHERE minnit_id = v_auth.minnit_id AND cycle_id = v_cycle.id
  FOR UPDATE;

  IF NOT FOUND OR v_progress.completed_deliveries < v_progress.target_deliveries THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'MYSTERY_BOX_LOCKED',
      'completed_deliveries', COALESCE(v_progress.completed_deliveries, 0),
      'target_deliveries', COALESCE(v_progress.target_deliveries, v_cycle.mystery_box_target)
    );
  END IF;

  IF v_progress.status = 'CLAIMED' OR EXISTS (
    SELECT 1 FROM public.rider_mystery_box_claims WHERE minnit_id = v_auth.minnit_id AND cycle_id = v_cycle.id
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'ALREADY_CLAIMED');
  END IF;

  SELECT SUM(probability_pct) INTO v_total_prob
  FROM public.reward_mystery_box_prizes
  WHERE is_active = true;

  IF v_total_prob IS NULL OR ABS(v_total_prob - 100.00) > 0.01 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_PRIZE_DISTRIBUTION');
  END IF;

  v_roll := public._rewards_csprng_unit() * v_total_prob;

  FOR v_prize IN
    SELECT * FROM public.reward_mystery_box_prizes
    WHERE is_active = true
    ORDER BY sort_order ASC
  LOOP
    v_cum_prob := v_cum_prob + v_prize.probability_pct;
    v_chosen_prize := v_prize;
    EXIT WHEN v_roll < v_cum_prob;
  END LOOP;

  -- Enforce ₹150 absolute maximum server-side
  v_prize_amount := LEAST(v_chosen_prize.prize_amount, COALESCE(v_cycle.max_mystery_prize, 150), 150);
  v_claim_id     := 'BOX-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

  v_ledger_id := public._rewards_credit_wallet(
    v_auth.minnit_id,
    'MYSTERY_BOX',
    v_prize_amount,
    v_claim_id,
    'MB:' || v_auth.minnit_id || ':' || v_cycle.id,
    'Mystery Reward Box (' || v_cycle.cycle_name || ')',
    'Unlocked after completing ' || v_progress.target_deliveries || ' verified deliveries',
    jsonb_build_object('cycle_id', v_cycle.id, 'prize_id', v_chosen_prize.id, 'deliveries', v_progress.completed_deliveries)
  );

  INSERT INTO public.rider_mystery_box_claims (
    id, minnit_id, cycle_id, deliveries_at_claim, prize_id, prize_amount, ledger_id
  ) VALUES (
    v_claim_id, v_auth.minnit_id, v_cycle.id, v_progress.completed_deliveries, v_chosen_prize.id, v_prize_amount, v_ledger_id
  );

  UPDATE public.rider_cycle_progress
  SET status     = 'CLAIMED',
      claimed_at = NOW(),
      updated_at = NOW()
  WHERE id = v_progress.id;

  SELECT balance INTO v_wallet_bal FROM public.rider_reward_wallets WHERE minnit_id = v_auth.minnit_id;

  RETURN jsonb_build_object(
    'success', true,
    'claim_id', v_claim_id,
    'cycle_id', v_cycle.id,
    'prize_id', v_chosen_prize.id,
    'prize_label', v_chosen_prize.label,
    'prize_amount', v_prize_amount,
    'ledger_id', v_ledger_id,
    'wallet_balance', v_wallet_bal
  );
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('success', false, 'error', 'ALREADY_CLAIMED');
END;
$$;

-- 9.7 Acknowledge Level-Up Event (never shown repeatedly)
CREATE OR REPLACE FUNCTION public.acknowledge_level_up_event(
  p_minnit_id TEXT,
  p_session_token TEXT,
  p_event_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth RECORD;
BEGIN
  SELECT * INTO v_auth FROM public._rewards_verify_session(p_minnit_id, p_session_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  UPDATE public.rider_level_events
  SET celebrated_at = COALESCE(celebrated_at, NOW())
  WHERE id = p_event_id
    AND minnit_id = v_auth.minnit_id;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- 9.8 Retrieve Paginated Reward Transaction History
CREATE OR REPLACE FUNCTION public.get_rider_reward_history(
  p_minnit_id TEXT,
  p_session_token TEXT,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth  RECORD;
  v_items JSONB;
  v_total INTEGER;
BEGIN
  SELECT * INTO v_auth FROM public._rewards_verify_session(p_minnit_id, p_session_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  SELECT COUNT(*)::INTEGER INTO v_total
  FROM public.rider_reward_ledger
  WHERE minnit_id = v_auth.minnit_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', l.id,
    'reward_type', l.reward_type,
    'amount', l.amount,
    'status', l.status,
    'reference_id', l.reference_id,
    'title', l.title,
    'description', l.description,
    'metadata', l.metadata,
    'created_at', l.created_at
  ) ORDER BY l.created_at DESC), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT * FROM public.rider_reward_ledger
    WHERE minnit_id = v_auth.minnit_id
    ORDER BY created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100)
    OFFSET GREATEST(COALESCE(p_offset, 0), 0)
  ) l;

  RETURN jsonb_build_object(
    'success', true,
    'total', v_total,
    'items', v_items
  );
END;
$$;

-- ─── 10. ADMIN-ONLY CONFIGURATION RPCS (SERVICE_ROLE ONLY) ─────────────────────

CREATE OR REPLACE FUNCTION public.admin_update_daily_mission_config(
  p_target_deliveries INTEGER,
  p_reward_amount INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.reward_daily_mission_config
  SET target_deliveries = p_target_deliveries,
      reward_amount     = p_reward_amount,
      updated_at        = NOW()
  WHERE id = 'default';
  RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_streak_config(
  p_required_active_days INTEGER,
  p_min_deliveries_per_day INTEGER,
  p_reward_amount INTEGER,
  p_default_weekly_off_dow INTEGER[] DEFAULT '{}'::integer[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.reward_streak_config
  SET required_active_days   = p_required_active_days,
      min_deliveries_per_day = p_min_deliveries_per_day,
      reward_amount          = p_reward_amount,
      default_weekly_off_dow = COALESCE(p_default_weekly_off_dow, '{}'::integer[]),
      updated_at             = NOW()
  WHERE id = 'default';
  RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_add_calendar_exemption(
  p_minnit_id TEXT,
  p_exemption_date DATE,
  p_exemption_type TEXT,
  p_reason TEXT DEFAULT NULL,
  p_approved_by TEXT DEFAULT 'Admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.rider_calendar_exemptions (minnit_id, exemption_date, exemption_type, reason, approved_by)
  VALUES (NULLIF(TRIM(p_minnit_id), ''), p_exemption_date, p_exemption_type, p_reason, p_approved_by)
  ON CONFLICT ((COALESCE(minnit_id, '__GLOBAL__')), exemption_date)
  DO UPDATE SET exemption_type = EXCLUDED.exemption_type, reason = EXCLUDED.reason, approved_by = EXCLUDED.approved_by;
  RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_spin_config(
  p_milestone_deliveries INTEGER,
  p_auto_unlock_enabled BOOLEAN,
  p_milestone_scope TEXT DEFAULT 'CYCLE',
  p_max_prize_amount INTEGER DEFAULT 60
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_max_prize_amount > 60 OR p_max_prize_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Spin max prize must be between 1 and 60');
  END IF;
  UPDATE public.reward_spin_config
  SET milestone_deliveries = p_milestone_deliveries,
      auto_unlock_enabled  = p_auto_unlock_enabled,
      milestone_scope      = p_milestone_scope,
      max_prize_amount     = p_max_prize_amount,
      updated_at           = NOW()
  WHERE id = 'default';
  RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_grant_spin_entitlement(
  p_minnit_id TEXT,
  p_milestone_key TEXT,
  p_source TEXT DEFAULT 'ADMIN_GRANT'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id TEXT;
BEGIN
  INSERT INTO public.rider_spin_entitlements (minnit_id, source, milestone_key, status)
  VALUES (p_minnit_id, p_source, p_milestone_key, 'AVAILABLE')
  ON CONFLICT (minnit_id, milestone_key) DO NOTHING
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('success', true, 'entitlement_id', v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_mystery_box_prizes(p_prizes JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_total NUMERIC := 0;
  v_item  JSONB;
  v_amt   INTEGER;
  v_prob  NUMERIC;
BEGIN
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_prizes)
  LOOP
    v_amt  := (v_item->>'prize_amount')::INTEGER;
    v_prob := (v_item->>'probability_pct')::NUMERIC;
    IF v_amt <= 0 OR v_amt > 150 THEN
      RETURN jsonb_build_object('success', false, 'error', 'Mystery Box prize must be 1..150');
    END IF;
    IF v_prob <= 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'Probability must be > 0');
    END IF;
    v_total := v_total + v_prob;
  END LOOP;

  IF ABS(v_total - 100.00) > 0.01 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Probabilities must sum to 100%');
  END IF;

  UPDATE public.reward_mystery_box_prizes SET is_active = false, updated_at = NOW();

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_prizes)
  LOOP
    INSERT INTO public.reward_mystery_box_prizes (id, label, prize_amount, probability_pct, is_active, sort_order)
    VALUES (
      v_item->>'id',
      COALESCE(v_item->>'label', '₹' || (v_item->>'prize_amount') || ' Cash Bonus'),
      (v_item->>'prize_amount')::INTEGER,
      (v_item->>'probability_pct')::NUMERIC,
      true,
      COALESCE((v_item->>'sort_order')::INTEGER, 0)
    )
    ON CONFLICT (id) DO UPDATE
    SET label           = EXCLUDED.label,
        prize_amount    = EXCLUDED.prize_amount,
        probability_pct = EXCLUDED.probability_pct,
        is_active       = true,
        sort_order      = EXCLUDED.sort_order,
        updated_at      = NOW();
  END LOOP;

  RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_upsert_reward_cycle(
  p_id TEXT,
  p_cycle_name TEXT,
  p_cycle_start TIMESTAMPTZ,
  p_cycle_end TIMESTAMPTZ,
  p_mystery_box_target INTEGER DEFAULT 40,
  p_max_mystery_prize INTEGER DEFAULT 150,
  p_activate BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_max_mystery_prize > 150 OR p_max_mystery_prize <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Mystery Box max prize cannot exceed 150');
  END IF;

  IF p_activate THEN
    UPDATE public.reward_cycles SET is_active = false, updated_at = NOW() WHERE is_active = true AND id <> p_id;
  END IF;

  INSERT INTO public.reward_cycles (id, cycle_name, cycle_start, cycle_end, mystery_box_target, max_mystery_prize, is_active)
  VALUES (p_id, p_cycle_name, p_cycle_start, p_cycle_end, p_mystery_box_target, p_max_mystery_prize, p_activate)
  ON CONFLICT (id) DO UPDATE
  SET cycle_name         = EXCLUDED.cycle_name,
      cycle_start        = EXCLUDED.cycle_start,
      cycle_end          = EXCLUDED.cycle_end,
      mystery_box_target = EXCLUDED.mystery_box_target,
      max_mystery_prize  = EXCLUDED.max_mystery_prize,
      is_active          = EXCLUDED.is_active,
      updated_at         = NOW();

  RETURN jsonb_build_object('success', true, 'cycle_id', p_id);
END;
$$;

-- ─── 11. FUNCTION EXECUTE PERMISSIONS ─────────────────────────────────────────

-- Internal helpers & trigger: not callable from REST/RPC
REVOKE ALL ON FUNCTION public._rewards_csprng_unit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._rewards_resolve_rider(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._rewards_verify_session(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._rewards_ensure_wallet(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._rewards_credit_wallet(TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._rewards_recalculate_daily_mission(TEXT, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._rewards_is_eligible_working_day(TEXT, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._rewards_recalculate_streak(TEXT, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._rewards_recalculate_cycle_progress(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._rewards_evaluate_spin_entitlements(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._rewards_recalculate_level(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._rewards_sync_all_for_rider(TEXT, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trg_sync_verified_delivery_to_rewards() FROM PUBLIC, anon, authenticated;

-- Admin-only functions: service_role / postgres only
REVOKE ALL ON FUNCTION public.admin_update_daily_mission_config(INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_update_streak_config(INTEGER, INTEGER, INTEGER, INTEGER[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_add_calendar_exemption(TEXT, DATE, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_update_spin_config(INTEGER, BOOLEAN, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_grant_spin_entitlement(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_update_mystery_box_prizes(JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_upsert_reward_cycle(TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, INTEGER, BOOLEAN) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_update_daily_mission_config(INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_streak_config(INTEGER, INTEGER, INTEGER, INTEGER[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_add_calendar_exemption(TEXT, DATE, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_spin_config(INTEGER, BOOLEAN, TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_grant_spin_entitlement(TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_mystery_box_prizes(JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_upsert_reward_cycle(TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, INTEGER, BOOLEAN) TO service_role;

-- Rider-facing functions: require valid (minnit_id, session_token) verified internally
GRANT EXECUTE ON FUNCTION public.get_rider_rewards_dashboard(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_rider_rewards_progress(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_daily_mission_reward(TEXT, TEXT, DATE) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_streak_reward(TEXT, TEXT, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_rider_spin(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_mystery_box(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acknowledge_level_up_event(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_rider_reward_history(TEXT, TEXT, INTEGER, INTEGER) TO anon, authenticated;
