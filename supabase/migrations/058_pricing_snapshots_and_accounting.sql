-- ============================================================
-- Crenelle — Event Pricing Snapshots, Anti-Spoofing & Accounting
-- Migration: 058_pricing_snapshots_and_accounting.sql
-- ============================================================
--
-- Wave A foundation:
--   1. Event-level pricing snapshot columns on public.events
--   2. Migrate non-custom organizer_payment_settings default 5% -> 3%
--   3. Grandfather all pre-existing events (unlimited free seats, <= 3%, ₦10k cap)
--   4. BEFORE INSERT OR UPDATE anti-spoofing trigger on public.events
--   5. Separated accounting columns on public.payments + historical backfill
--   6. Update process_charge_success RPC to persist actual Paystack fees & net revenue
--   7. Update v_monthly_revenue & v_event_revenue (security_invoker = true)
-- ============================================================

BEGIN;

-- ── 1. Event pricing snapshot columns ────────────────────────────────────────

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS pricing_version text NOT NULL DEFAULT 'v2_transition',
  ADD COLUMN IF NOT EXISTS platform_fee_percent numeric(5,2) NOT NULL DEFAULT 3.00
    CHECK (platform_fee_percent >= 0 AND platform_fee_percent <= 100),
  ADD COLUMN IF NOT EXISTS platform_fee_cap_kobo integer DEFAULT 1000000
    CHECK (platform_fee_cap_kobo IS NULL OR platform_fee_cap_kobo >= 0),
  ADD COLUMN IF NOT EXISTS included_free_seats integer DEFAULT NULL
    CHECK (included_free_seats IS NULL OR included_free_seats >= 0),
  ADD COLUMN IF NOT EXISTS purchased_free_seats integer NOT NULL DEFAULT 0
    CHECK (purchased_free_seats >= 0),
  ADD COLUMN IF NOT EXISTS additional_seat_block_size integer NOT NULL DEFAULT 100
    CHECK (additional_seat_block_size > 0),
  ADD COLUMN IF NOT EXISTS additional_seat_block_price_kobo integer NOT NULL DEFAULT 500000
    CHECK (additional_seat_block_price_kobo >= 0),
  ADD COLUMN IF NOT EXISTS feature_entitlement text NOT NULL DEFAULT 'core'
    CHECK (feature_entitlement IN ('core', 'pro_event_pack', 'enterprise')),
  ADD COLUMN IF NOT EXISTS fee_bearer text NOT NULL DEFAULT 'buyer'
    CHECK (fee_bearer IN ('buyer', 'organizer')),
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'NGN',
  ADD COLUMN IF NOT EXISTS pricing_effective_at timestamptz NOT NULL DEFAULT now();

COMMENT ON COLUMN public.events.pricing_version IS
  'Immutable pricing plan identifier snapshotted when the event was created.';
COMMENT ON COLUMN public.events.platform_fee_cap_kobo IS
  'Per-checkout cap on Crenelle net platform fee in kobo (1,000,000 = ₦10,000). Paystack fee is separate.';
COMMENT ON COLUMN public.events.included_free_seats IS
  'Included zero-value access seats for this event. NULL means unlimited (legacy/grandfathered or custom).';

-- ── 2. Migrate organizer_payment_settings default 5.00% -> 3.00% ─────────────

ALTER TABLE public.organizer_payment_settings
  ADD COLUMN IF NOT EXISTS custom_fee_override boolean NOT NULL DEFAULT false;

ALTER TABLE public.organizer_payment_settings
  ALTER COLUMN platform_fee_percent SET DEFAULT 3.00;

UPDATE public.organizer_payment_settings
SET
  platform_fee_percent = 3.00,
  updated_at = now()
WHERE custom_fee_override = false
  AND platform_fee_percent = 5.00;

-- ── 3. Grandfather all existing events ───────────────────────────────────────

UPDATE public.events e
SET
  pricing_version = 'legacy_grandfathered',
  platform_fee_percent = COALESCE(
    (
      SELECT LEAST(ops.platform_fee_percent, 3.00)
      FROM public.organizer_payment_settings ops
      WHERE ops.organizer_id = e.organizer_id
    ),
    3.00
  ),
  platform_fee_cap_kobo = 1000000,
  included_free_seats = NULL,
  purchased_free_seats = 0,
  additional_seat_block_size = 100,
  additional_seat_block_price_kobo = 500000,
  feature_entitlement = 'core',
  fee_bearer = 'buyer',
  currency = 'NGN',
  pricing_effective_at = COALESCE(e.created_at, now());

-- ── 4. Anti-spoofing BEFORE INSERT OR UPDATE trigger on public.events ────────

CREATE OR REPLACE FUNCTION public.enforce_event_pricing_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_privileged boolean;
  v_custom_rate numeric(5,2);
BEGIN
  -- Inside SECURITY DEFINER, current_user is the function owner (postgres),
  -- NOT the caller. Check Supabase's JWT role via auth.role() and session_user
  -- (PostgREST connects with session_user = 'authenticator').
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

    NEW.pricing_version := 'v2_transition';
    NEW.platform_fee_percent := COALESCE(v_custom_rate, 3.00);
    NEW.platform_fee_cap_kobo := 1000000;
    NEW.included_free_seats := NULL;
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

DROP TRIGGER IF EXISTS trg_enforce_event_pricing_snapshot ON public.events;
CREATE TRIGGER trg_enforce_event_pricing_snapshot
  BEFORE INSERT OR UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_event_pricing_snapshot();

-- ── 5. Separated accounting fields on public.payments ────────────────────────
-- Note: platform_fee_kobo is retained as the gross checkout surcharge for
-- legacy query compatibility. net_crenelle_revenue_kobo is the authoritative
-- net revenue earned by Crenelle after Paystack processing fees.

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS ticket_value_kobo integer CHECK (ticket_value_kobo >= 0),
  ADD COLUMN IF NOT EXISTS gross_checkout_surcharge_kobo integer CHECK (gross_checkout_surcharge_kobo >= 0),
  ADD COLUMN IF NOT EXISTS estimated_paystack_fee_kobo integer CHECK (estimated_paystack_fee_kobo >= 0),
  ADD COLUMN IF NOT EXISTS actual_paystack_fee_kobo integer CHECK (actual_paystack_fee_kobo >= 0),
  ADD COLUMN IF NOT EXISTS net_crenelle_revenue_kobo integer,
  ADD COLUMN IF NOT EXISTS fee_bearer text NOT NULL DEFAULT 'buyer'
    CHECK (fee_bearer IN ('buyer', 'organizer')),
  ADD COLUMN IF NOT EXISTS pricing_version text;

COMMENT ON COLUMN public.payments.platform_fee_kobo IS
  'Legacy gross checkout surcharge (buyer uplift over ticket value, including Paystack fees). Use net_crenelle_revenue_kobo for Crenelle net revenue.';
COMMENT ON COLUMN public.payments.net_crenelle_revenue_kobo IS
  'Authoritative net Crenelle platform revenue in kobo after deducting Paystack processing fees.';

-- Backfill existing payments rows that have a verified charge.success webhook
WITH latest_charge_webhooks AS (
  SELECT DISTINCT ON (we.paystack_reference)
    we.paystack_reference,
    CASE
      WHEN (we.raw_payload->'data'->>'fees') ~ '^\d+$'
        THEN (we.raw_payload->'data'->>'fees')::integer
      ELSE NULL
    END AS webhook_fees_kobo
  FROM public.webhook_events we
  WHERE we.source = 'paystack'
    AND we.event_type = 'charge.success'
    AND we.signature_valid = true
    AND we.paystack_reference IS NOT NULL
  ORDER BY we.paystack_reference, we.received_at DESC
)
UPDATE public.payments p
SET
  ticket_value_kobo = COALESCE(
    p.ticket_value_kobo,
    p.organiser_amount_kobo,
    GREATEST(0, p.amount_kobo - COALESCE(p.platform_fee_kobo, 0))
  ),
  gross_checkout_surcharge_kobo = COALESCE(
    p.gross_checkout_surcharge_kobo,
    p.platform_fee_kobo,
    GREATEST(0, p.amount_kobo - COALESCE(p.organiser_amount_kobo, 0))
  ),
  estimated_paystack_fee_kobo = COALESCE(
    p.estimated_paystack_fee_kobo,
    CASE
      WHEN (p.metadata->>'paystack_fee_kobo') ~ '^\d+$' THEN (p.metadata->>'paystack_fee_kobo')::integer
      ELSE LEAST(
        ROUND(p.amount_kobo * 0.015)::integer + CASE WHEN p.amount_kobo >= 250000 THEN 10000 ELSE 0 END,
        200000
      )
    END
  ),
  actual_paystack_fee_kobo = COALESCE(
    p.actual_paystack_fee_kobo,
    CASE
      WHEN p.status = 'paid' THEN COALESCE(
        lcw.webhook_fees_kobo,
        CASE
          WHEN (p.metadata->>'paystack_fee_kobo') ~ '^\d+$' THEN (p.metadata->>'paystack_fee_kobo')::integer
          ELSE LEAST(
            ROUND(p.amount_kobo * 0.015)::integer + CASE WHEN p.amount_kobo >= 250000 THEN 10000 ELSE 0 END,
            200000
          )
        END
      )
      ELSE NULL
    END
  ),
  pricing_version = COALESCE(p.pricing_version, 'legacy_grandfathered')
FROM latest_charge_webhooks lcw
WHERE lcw.paystack_reference = p.paystack_reference;

-- Ensure any payment row without a matching webhook still gets backfilled cleanly
UPDATE public.payments p
SET
  ticket_value_kobo = COALESCE(
    p.ticket_value_kobo,
    p.organiser_amount_kobo,
    GREATEST(0, p.amount_kobo - COALESCE(p.platform_fee_kobo, 0))
  ),
  gross_checkout_surcharge_kobo = COALESCE(
    p.gross_checkout_surcharge_kobo,
    p.platform_fee_kobo,
    GREATEST(0, p.amount_kobo - COALESCE(p.organiser_amount_kobo, 0))
  ),
  estimated_paystack_fee_kobo = COALESCE(
    p.estimated_paystack_fee_kobo,
    CASE
      WHEN (p.metadata->>'paystack_fee_kobo') ~ '^\d+$' THEN (p.metadata->>'paystack_fee_kobo')::integer
      ELSE LEAST(
        ROUND(p.amount_kobo * 0.015)::integer + CASE WHEN p.amount_kobo >= 250000 THEN 10000 ELSE 0 END,
        200000
      )
    END
  ),
  actual_paystack_fee_kobo = COALESCE(
    p.actual_paystack_fee_kobo,
    CASE
      WHEN p.status = 'paid' THEN
        CASE
          WHEN (p.metadata->>'paystack_fee_kobo') ~ '^\d+$' THEN (p.metadata->>'paystack_fee_kobo')::integer
          ELSE LEAST(
            ROUND(p.amount_kobo * 0.015)::integer + CASE WHEN p.amount_kobo >= 250000 THEN 10000 ELSE 0 END,
            200000
          )
        END
      ELSE NULL
    END
  ),
  pricing_version = COALESCE(p.pricing_version, 'legacy_grandfathered')
WHERE p.ticket_value_kobo IS NULL
   OR p.gross_checkout_surcharge_kobo IS NULL
   OR p.estimated_paystack_fee_kobo IS NULL;

UPDATE public.payments
SET net_crenelle_revenue_kobo = COALESCE(gross_checkout_surcharge_kobo, platform_fee_kobo, 0) - COALESCE(actual_paystack_fee_kobo, estimated_paystack_fee_kobo, 0)
WHERE net_crenelle_revenue_kobo IS NULL;

-- ── 6. Update process_charge_success RPC with actual Paystack fees ───────────
-- Preserves exact error-handling contract from migrations 040 & 053:
--   - WHEN raise_exception -> returns 'business_error'
--   - Transient/unexpected errors propagate (no WHEN OTHERS swallow)

DROP FUNCTION IF EXISTS public.process_charge_success(text, bigint, text, timestamptz, integer);

CREATE OR REPLACE FUNCTION public.process_charge_success(
  p_reference               text,
  p_paystack_transaction_id bigint,
  p_channel                 text,
  p_paid_at                 timestamptz,
  p_amount_kobo             integer,
  p_paystack_fee_kobo       integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment             record;
  v_existing_inv        record;
  v_new_inv_id          uuid;
  v_result              jsonb;
  v_actual_paystack_fee integer;
  v_net_crenelle        integer;
  v_organiser_payout    integer;
BEGIN
  -- ── 1. Look up the payment record ──────────────────────────
  SELECT *
  INTO v_payment
  FROM public.payments
  WHERE paystack_reference = p_reference
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'outcome', 'not_found',
      'message', 'No payment record found for reference'
    );
  END IF;

  -- ── 2. Idempotency: bail early if already paid ─────────────
  IF v_payment.status = 'paid' THEN
    RETURN jsonb_build_object(
      'outcome', 'already_processed',
      'invitation_id', NULL,
      'attendee_id', v_payment.attendee_id,
      'event_id', v_payment.event_id
    );
  END IF;

  -- ── 3. Amount fraud check ──────────────────────────────────
  IF p_amount_kobo < v_payment.amount_kobo THEN
    UPDATE public.payments
    SET
      status              = 'failed',
      webhook_received_at = now()
    WHERE paystack_reference = p_reference;

    RETURN jsonb_build_object(
      'outcome', 'amount_mismatch',
      'expected', v_payment.amount_kobo,
      'received', p_amount_kobo
    );
  END IF;

  -- ── 4. Update payment -> paid + separated accounting ───────
  v_actual_paystack_fee := COALESCE(
    p_paystack_fee_kobo,
    v_payment.estimated_paystack_fee_kobo,
    0
  );

  IF COALESCE(v_payment.fee_bearer, 'buyer') = 'organizer' THEN
    v_net_crenelle := COALESCE(v_payment.net_crenelle_revenue_kobo, 0);
    v_organiser_payout := GREATEST(
      0,
      COALESCE(v_payment.ticket_value_kobo, p_amount_kobo) - v_net_crenelle - v_actual_paystack_fee
    );
  ELSE
    v_net_crenelle := COALESCE(
      v_payment.gross_checkout_surcharge_kobo,
      v_payment.platform_fee_kobo,
      0
    ) - v_actual_paystack_fee;
    v_organiser_payout := v_payment.organiser_amount_kobo;
  END IF;

  UPDATE public.payments
  SET
    status                    = 'paid',
    paystack_transaction_id   = p_paystack_transaction_id,
    paystack_channel          = p_channel,
    paid_at                   = COALESCE(p_paid_at, now()),
    webhook_received_at       = now(),
    actual_paystack_fee_kobo  = v_actual_paystack_fee,
    net_crenelle_revenue_kobo = v_net_crenelle,
    organiser_amount_kobo     = v_organiser_payout
  WHERE paystack_reference = p_reference;

  -- ── 4b. Increment coupon usage if a coupon was used ────────
  IF v_payment.coupon_id IS NOT NULL THEN
    UPDATE public.coupon_codes
    SET
      times_used = times_used + 1,
      updated_at = now()
    WHERE id = v_payment.coupon_id
      AND (max_uses IS NULL OR times_used < max_uses);
  END IF;

  -- ── 5. Update attendee -> accepted ─────────────────────────
  IF v_payment.attendee_id IS NOT NULL THEN
    UPDATE public.attendees
    SET registration_status = 'accepted'
    WHERE id = v_payment.attendee_id;
  END IF;

  -- ── 6. Upsert invitation ───────────────────────────────────
  SELECT id
  INTO v_existing_inv
  FROM public.invitations
  WHERE attendee_id = v_payment.attendee_id
    AND event_id    = v_payment.event_id
  LIMIT 1;

  IF v_existing_inv IS NULL THEN
    INSERT INTO public.invitations (
      event_id,
      attendee_id,
      party_size,
      status,
      ticket_tier_id,
      payment_reference,
      payment_status,
      amount_paid_kobo,
      paid_at
    ) VALUES (
      v_payment.event_id,
      v_payment.attendee_id,
      1,
      'active',
      v_payment.ticket_tier_id,
      p_reference,
      'paid',
      p_amount_kobo,
      COALESCE(p_paid_at, now())
    )
    RETURNING id INTO v_new_inv_id;

    v_result := jsonb_build_object(
      'outcome',        'created',
      'invitation_id',  v_new_inv_id,
      'attendee_id',    v_payment.attendee_id,
      'event_id',       v_payment.event_id
    );
  ELSE
    UPDATE public.invitations
    SET
      status            = 'active',
      payment_reference = p_reference,
      payment_status    = 'paid',
      amount_paid_kobo  = p_amount_kobo,
      paid_at           = COALESCE(p_paid_at, now())
    WHERE id = v_existing_inv.id;

    v_result := jsonb_build_object(
      'outcome',        'updated',
      'invitation_id',  v_existing_inv.id,
      'attendee_id',    v_payment.attendee_id,
      'event_id',       v_payment.event_id
    );
  END IF;

  RETURN v_result;

EXCEPTION
  WHEN raise_exception THEN
    RETURN jsonb_build_object(
      'outcome',  'business_error',
      'sqlstate', SQLSTATE,
      'message',  SQLERRM
    );
END;
$$;

COMMENT ON FUNCTION public.process_charge_success(text, bigint, text, timestamptz, integer, integer) IS
  'Atomically processes a Paystack charge.success event: marks payment paid with actual Paystack fees and net Crenelle revenue, increments coupon usage, accepts attendee, and upserts invitation.';

REVOKE ALL ON FUNCTION public.process_charge_success(text, bigint, text, timestamptz, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.process_charge_success(text, bigint, text, timestamptz, integer, integer) TO service_role;

-- ── 7. Refresh revenue views (preserving security_invoker & column order) ───

CREATE OR REPLACE VIEW public.v_monthly_revenue
  WITH (security_invoker = true)
AS
SELECT
  date_trunc('month', paid_at) AS month,
  COALESCE(currency, 'NGN') AS currency,
  COUNT(*)::bigint AS transaction_count,
  COALESCE(SUM(amount_kobo), 0)::bigint AS gmv_kobo,
  COALESCE(SUM(COALESCE(net_crenelle_revenue_kobo, platform_fee_kobo)), 0)::bigint AS platform_revenue_kobo,
  COALESCE(SUM(organiser_amount_kobo), 0)::bigint AS organiser_payouts_kobo,
  COALESCE(SUM(COALESCE(ticket_value_kobo, organiser_amount_kobo)), 0)::bigint AS ticket_value_kobo,
  COALESCE(SUM(COALESCE(gross_checkout_surcharge_kobo, platform_fee_kobo)), 0)::bigint AS gross_checkout_surcharge_kobo,
  COALESCE(SUM(COALESCE(actual_paystack_fee_kobo, estimated_paystack_fee_kobo)), 0)::bigint AS actual_paystack_fee_kobo,
  COALESCE(SUM(COALESCE(net_crenelle_revenue_kobo, platform_fee_kobo)), 0)::bigint AS net_crenelle_revenue_kobo
FROM public.payments
WHERE status = 'paid'
GROUP BY date_trunc('month', paid_at), COALESCE(currency, 'NGN');

COMMENT ON VIEW public.v_monthly_revenue IS
  'Aggregated monthly revenue metrics grouped by currency and calendar month, separating gross surcharge, Paystack fee, and net Crenelle revenue.';

CREATE OR REPLACE VIEW public.v_event_revenue
  WITH (security_invoker = true)
AS
SELECT
  e.id AS event_id,
  e.name AS event_title,
  e.organizer_id,
  COALESCE(p.currency, 'NGN') AS currency,
  COUNT(p.id)::bigint AS tickets_sold,
  COALESCE(SUM(p.amount_kobo), 0)::bigint AS gmv_kobo,
  COALESCE(SUM(COALESCE(p.net_crenelle_revenue_kobo, p.platform_fee_kobo)), 0)::bigint AS platform_fee_kobo,
  COALESCE(SUM(p.organiser_amount_kobo), 0)::bigint AS organiser_amount_kobo,
  MAX(p.paid_at) AS last_payment_at,
  COALESCE(SUM(COALESCE(p.ticket_value_kobo, p.organiser_amount_kobo)), 0)::bigint AS ticket_value_kobo,
  COALESCE(SUM(COALESCE(p.gross_checkout_surcharge_kobo, p.platform_fee_kobo)), 0)::bigint AS gross_checkout_surcharge_kobo,
  COALESCE(SUM(COALESCE(p.actual_paystack_fee_kobo, p.estimated_paystack_fee_kobo)), 0)::bigint AS actual_paystack_fee_kobo,
  COALESCE(SUM(COALESCE(p.net_crenelle_revenue_kobo, p.platform_fee_kobo)), 0)::bigint AS net_crenelle_revenue_kobo
FROM public.payments p
JOIN public.events e ON e.id = p.event_id
WHERE p.status = 'paid'
GROUP BY e.id, e.name, e.organizer_id, COALESCE(p.currency, 'NGN');

COMMENT ON VIEW public.v_event_revenue IS
  'Per-event aggregated revenue breakdown with separated Paystack and net Crenelle revenue. Uses events.name.';

COMMIT;
