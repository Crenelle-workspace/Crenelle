-- ============================================================
-- Crenelle — Centralized Access Seat Engine & Free-Seat Allowance
-- Migration: 060_access_seat_engine_and_allowance_trigger.sql
-- ============================================================
--
-- Wave B:
--   1. platform_pricing_settings for zero-redeploy effective-date control
--   2. Activate included_free_seats = 100 & pricing_version = 'v2_2026'
--      for newly created events on/after free_seat_limit_effective_at
--   3. Add waitlist_reason on public.attendees ('registration_cap' | 'free_seat_allowance')
--   4. Central RPC get_event_seat_usage(p_event_id)
--   5. Trigger enforce_free_seat_allowance() on public.invitations
--   6. Canonical deadlock-free trigger order on public.invitations:
--        trigger_1_enforce_status_transition (BEFORE UPDATE)
--        trigger_2_enforce_single_checkin    (BEFORE UPDATE)
--        trigger_3_enforce_free_seat_allowance (BEFORE INSERT OR UPDATE — locks events FIRST)
--        trigger_4_enforce_tier_capacity       (BEFORE INSERT OR UPDATE — locks ticket_tiers SECOND)
-- ============================================================

BEGIN;

-- ── 1. Platform pricing settings (effective-date control) ────────────────────

CREATE TABLE IF NOT EXISTS public.platform_pricing_settings (
  key         text        PRIMARY KEY,
  value_text  text        NOT NULL,
  description text,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_pricing_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role read platform_pricing_settings" ON public.platform_pricing_settings;
CREATE POLICY "Service role read platform_pricing_settings"
  ON public.platform_pricing_settings FOR SELECT
  TO service_role
  USING (true);

INSERT INTO public.platform_pricing_settings (key, value_text, description)
VALUES (
  'free_seat_limit_effective_at',
  now()::text,
  'ISO timestamp at/after which newly created events receive included_free_seats = 100 under v2_2026 pricing. Set into the future to hold a notice window.'
)
ON CONFLICT (key) DO NOTHING;

-- ── 2. Update event pricing snapshot trigger to honor effective date ─────────

CREATE OR REPLACE FUNCTION public.enforce_event_pricing_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_privileged    boolean;
  v_custom_rate      numeric(5,2);
  v_effective_raw    text;
  v_effective_at     timestamptz;
  v_enforce_v2_seats boolean;
BEGIN
  v_is_privileged := (COALESCE((SELECT auth.role()), '') = 'service_role')
                     OR (session_user IN ('postgres', 'supabase_admin'));

  IF v_is_privileged THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    SELECT ops.platform_fee_percent
    INTO v_custom_rate
    FROM public.organizer_payment_settings ops
    WHERE ops.organizer_id = NEW.organizer_id
      AND ops.custom_fee_override = true
    LIMIT 1;

    SELECT pps.value_text
    INTO v_effective_raw
    FROM public.platform_pricing_settings pps
    WHERE pps.key = 'free_seat_limit_effective_at';

    BEGIN
      v_effective_at := COALESCE(v_effective_raw::timestamptz, now());
    EXCEPTION WHEN OTHERS THEN
      v_effective_at := now();
    END;

    v_enforce_v2_seats := (now() >= v_effective_at);

    NEW.pricing_version := CASE WHEN v_enforce_v2_seats THEN 'v2_2026' ELSE 'v2_transition' END;
    NEW.platform_fee_percent := COALESCE(v_custom_rate, 3.00);
    NEW.platform_fee_cap_kobo := 1000000;
    NEW.included_free_seats := CASE WHEN v_enforce_v2_seats THEN 100 ELSE NULL END;
    NEW.purchased_free_seats := 0;
    NEW.additional_seat_block_size := 100;
    NEW.additional_seat_block_price_kobo := 500000;
    NEW.feature_entitlement := 'core';
    NEW.fee_bearer := 'buyer';
    NEW.currency := 'NGN';
    NEW.pricing_effective_at := now();
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.pricing_version := OLD.pricing_version;
    NEW.platform_fee_percent := OLD.platform_fee_percent;
    NEW.platform_fee_cap_kobo := OLD.platform_fee_cap_kobo;
    NEW.included_free_seats := OLD.included_free_seats;
    NEW.purchased_free_seats := OLD.purchased_free_seats;
    NEW.additional_seat_block_size := OLD.additional_seat_block_size;
    NEW.additional_seat_block_price_kobo := OLD.additional_seat_block_price_kobo;
    NEW.feature_entitlement := OLD.feature_entitlement;
    NEW.fee_bearer := OLD.fee_bearer;
    NEW.currency := OLD.currency;
    NEW.pricing_effective_at := OLD.pricing_effective_at;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

-- ── 3. Separate waitlist_reason on public.attendees ──────────────────────────

ALTER TABLE public.attendees
  ADD COLUMN IF NOT EXISTS waitlist_reason text
    CHECK (waitlist_reason IS NULL OR waitlist_reason IN ('registration_cap', 'free_seat_allowance'));

COMMENT ON COLUMN public.attendees.waitlist_reason IS
  'Distinguishes max_registrations overflow (registration_cap, eligible for auto-promotion on rejection) from free-seat allowance exhaustion (free_seat_allowance, requires capacity block or freed credential).';

-- ── 4. Index for fast per-event seat summation ───────────────────────────────

CREATE INDEX IF NOT EXISTS invitations_event_active_seats_idx
  ON public.invitations (event_id, status, payment_status)
  WHERE status NOT IN ('cancelled', 'expired');

-- ── 5. Central seat-usage calculation RPC ────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_event_seat_usage(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_uid        uuid;
  v_is_service        boolean;
  v_has_access        boolean;
  v_event             record;
  v_total_seats       bigint;
  v_paid_seats        bigint;
  v_free_seats        bigint;
  v_total_allowance   integer;
  v_remaining_free    integer;
BEGIN
  v_is_service := (COALESCE((SELECT auth.role()), '') = 'service_role')
                  OR (session_user IN ('postgres', 'supabase_admin'));

  SELECT
    id,
    organizer_id,
    pricing_version,
    included_free_seats,
    purchased_free_seats,
    additional_seat_block_size,
    additional_seat_block_price_kobo,
    currency
  INTO v_event
  FROM public.events
  WHERE id = p_event_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF NOT v_is_service THEN
    v_caller_uid := (SELECT auth.uid());
    IF v_caller_uid IS NULL THEN
      RAISE EXCEPTION 'UNAUTHORIZED_SEAT_USAGE_QUERY' USING ERRCODE = '42501';
    END IF;

    v_has_access := (v_event.organizer_id = v_caller_uid) OR EXISTS (
      SELECT 1
      FROM public.event_members em
      WHERE em.event_id = p_event_id
        AND em.member_id = v_caller_uid
    );

    IF NOT v_has_access THEN
      RAISE EXCEPTION 'FORBIDDEN_SEAT_USAGE_QUERY' USING ERRCODE = '42501';
    END IF;
  END IF;

  SELECT
    COALESCE(SUM(GREATEST(1, i.party_size)), 0),
    COALESCE(
      SUM(
        CASE
          WHEN i.payment_status = 'paid' AND COALESCE(i.amount_paid_kobo, 0) > 0
            THEN GREATEST(1, i.party_size)
          ELSE 0
        END
      ),
      0
    ),
    COALESCE(
      SUM(
        CASE
          WHEN i.payment_status IS DISTINCT FROM 'paid' OR COALESCE(i.amount_paid_kobo, 0) <= 0
            THEN GREATEST(1, i.party_size)
          ELSE 0
        END
      ),
      0
    )
  INTO v_total_seats, v_paid_seats, v_free_seats
  FROM public.invitations i
  WHERE i.event_id = p_event_id
    AND i.status NOT IN ('cancelled', 'expired');

  IF v_event.included_free_seats IS NULL THEN
    v_total_allowance := NULL;
    v_remaining_free := NULL;
  ELSE
    v_total_allowance := v_event.included_free_seats + COALESCE(v_event.purchased_free_seats, 0);
    v_remaining_free := GREATEST(0, v_total_allowance - v_free_seats::integer);
  END IF;

  RETURN jsonb_build_object(
    'event_id', p_event_id,
    'pricing_version', v_event.pricing_version,
    'total_access_seats', v_total_seats,
    'paid_access_seats', v_paid_seats,
    'free_access_seats', v_free_seats,
    'included_free_seats', v_event.included_free_seats,
    'purchased_free_seats', COALESCE(v_event.purchased_free_seats, 0),
    'total_free_allowance', v_total_allowance,
    'remaining_free_seats', v_remaining_free,
    'is_unlimited', (v_event.included_free_seats IS NULL),
    'block_size', COALESCE(v_event.additional_seat_block_size, 100),
    'block_price_kobo', COALESCE(v_event.additional_seat_block_price_kobo, 500000),
    'currency', COALESCE(v_event.currency, 'NGN')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_event_seat_usage(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_event_seat_usage(uuid) TO authenticated, service_role;

-- ── 6. Free-seat allowance trigger function ──────────────────────────────────

CREATE OR REPLACE FUNCTION public.enforce_free_seat_allowance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_included        integer;
  v_purchased       integer;
  v_allowance       integer;
  v_used_free_seats bigint;
  v_requested_seats integer;
  v_new_is_paid     boolean;
  v_old_was_counted boolean;
  v_old_was_paid    boolean;
BEGIN
  -- 1. Statuses that do not consume seats are always allowed (releases seats)
  IF NEW.status IN ('cancelled', 'expired') THEN
    RETURN NEW;
  END IF;

  -- 2. Paid credentials (final amount > 0) never consume free-seat allowance
  v_new_is_paid := (NEW.payment_status = 'paid' AND COALESCE(NEW.amount_paid_kobo, 0) > 0);
  IF v_new_is_paid THEN
    RETURN NEW;
  END IF;

  v_requested_seats := GREATEST(1, COALESCE(NEW.party_size, 1));

  -- 3. On UPDATE: never block door check-ins (pending/active -> checked_in),
  --    seat_info edits, tier edits, or party_size reductions when the row was
  --    already an active free credential with >= requested seats.
  IF TG_OP = 'UPDATE' THEN
    v_old_was_counted := (OLD.status NOT IN ('cancelled', 'expired'));
    v_old_was_paid := (OLD.payment_status = 'paid' AND COALESCE(OLD.amount_paid_kobo, 0) > 0);

    IF v_old_was_counted AND (NOT v_old_was_paid) AND v_requested_seats <= GREATEST(1, COALESCE(OLD.party_size, 1)) THEN
      RETURN NEW;
    END IF;
  END IF;

  -- 4. Lock parent event row FIRST (before trigger_4 locks ticket_tiers) to
  --    serialize concurrent free-seat allocations without AB-BA deadlocks.
  SELECT included_free_seats, COALESCE(purchased_free_seats, 0)
  INTO v_included, v_purchased
  FROM public.events
  WHERE id = NEW.event_id
  FOR UPDATE;

  -- Grandfathered / unlimited free-seat event
  IF NOT FOUND OR v_included IS NULL THEN
    RETURN NEW;
  END IF;

  v_allowance := v_included + v_purchased;

  SELECT COALESCE(SUM(GREATEST(1, i.party_size)), 0)
  INTO v_used_free_seats
  FROM public.invitations i
  WHERE i.event_id = NEW.event_id
    AND i.status NOT IN ('cancelled', 'expired')
    AND (i.payment_status IS DISTINCT FROM 'paid' OR COALESCE(i.amount_paid_kobo, 0) <= 0)
    AND i.id IS DISTINCT FROM NEW.id;

  IF (v_used_free_seats + v_requested_seats) > v_allowance THEN
    RAISE EXCEPTION 'free_seat_allowance_exceeded'
      USING
        DETAIL = format(
          'Event %s free-seat allowance is %s (%s used, requested %s more).',
          NEW.event_id,
          v_allowance,
          v_used_free_seats,
          v_requested_seats
        ),
        ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

-- ── 7. Canonical trigger ordering on public.invitations ──────────────────────
-- Guarantees strict lock hierarchy: events FOR UPDATE (trigger_3) -> ticket_tiers FOR UPDATE (trigger_4)

DROP TRIGGER IF EXISTS trigger_3_enforce_tier_capacity       ON public.invitations;
DROP TRIGGER IF EXISTS trigger_3_enforce_free_seat_allowance ON public.invitations;
DROP TRIGGER IF EXISTS trigger_4_enforce_tier_capacity       ON public.invitations;
DROP TRIGGER IF EXISTS trigger_4_enforce_free_seat_allowance ON public.invitations;

CREATE TRIGGER trigger_3_enforce_free_seat_allowance
  BEFORE INSERT OR UPDATE ON public.invitations
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_free_seat_allowance();

CREATE TRIGGER trigger_4_enforce_tier_capacity
  BEFORE INSERT OR UPDATE ON public.invitations
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_tier_capacity();

COMMIT;
