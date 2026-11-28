-- ============================================================
-- Crenelle — Self-Service Capacity Block Purchases (₦5,000 / 100 Seats)
-- Migration: 061_capacity_block_purchases.sql
-- ============================================================
--
-- Dedicated ledger and atomic Paystack confirmation/refund RPCs
-- for zero-value capacity block purchases. Kept separate from
-- public.payments so organiser ticket payout & settlement reports
-- are never polluted by platform capacity upgrades.
-- ============================================================

BEGIN;

-- ── 1. event_capacity_purchases ledger ───────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.event_capacity_purchases (
  id                          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id                    uuid        NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
  organizer_id                uuid        NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  purchased_by                uuid        NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  paystack_reference          text        NOT NULL UNIQUE,
  paystack_transaction_id     bigint,
  blocks_purchased            integer     NOT NULL CHECK (blocks_purchased > 0 AND blocks_purchased <= 500),
  seats_per_block             integer     NOT NULL DEFAULT 100 CHECK (seats_per_block > 0),
  seats_added                 integer     NOT NULL CHECK (seats_added = blocks_purchased * seats_per_block),
  unit_price_kobo             integer     NOT NULL DEFAULT 500000 CHECK (unit_price_kobo > 0),
  amount_kobo                 integer     NOT NULL CHECK (amount_kobo = blocks_purchased * unit_price_kobo),
  estimated_paystack_fee_kobo integer     NOT NULL DEFAULT 0 CHECK (estimated_paystack_fee_kobo >= 0),
  actual_paystack_fee_kobo    integer     CHECK (actual_paystack_fee_kobo >= 0),
  net_crenelle_revenue_kobo   integer,
  currency                    text        NOT NULL DEFAULT 'NGN',
  status                      text        NOT NULL DEFAULT 'pending'
                                CHECK (status IN ('pending', 'paid', 'failed', 'abandoned', 'refunded')),
  payer_email                 text        NOT NULL,
  paystack_channel            text,
  metadata                    jsonb,
  webhook_received_at         timestamptz,
  paid_at                     timestamptz,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.event_capacity_purchases IS
  'Audit trail for self-service zero-value capacity block purchases (₦5,000 per 100 seats).';

CREATE INDEX IF NOT EXISTS event_capacity_purchases_event_id_idx
  ON public.event_capacity_purchases (event_id, created_at DESC);

CREATE INDEX IF NOT EXISTS event_capacity_purchases_status_paid_at_idx
  ON public.event_capacity_purchases (status, paid_at DESC, currency);

ALTER TABLE public.event_capacity_purchases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Organisers can read capacity purchases for their events" ON public.event_capacity_purchases;
CREATE POLICY "Organisers can read capacity purchases for their events"
  ON public.event_capacity_purchases FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_capacity_purchases.event_id
        AND e.organizer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Co-organisers can read capacity purchases for their events" ON public.event_capacity_purchases;
CREATE POLICY "Co-organisers can read capacity purchases for their events"
  ON public.event_capacity_purchases FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.event_members em
      WHERE em.event_id = event_capacity_purchases.event_id
        AND em.member_id = auth.uid()
        AND em.role = 'co_organiser'
    )
  );

DROP TRIGGER IF EXISTS event_capacity_purchases_updated_at ON public.event_capacity_purchases;
CREATE TRIGGER event_capacity_purchases_updated_at
  BEFORE UPDATE ON public.event_capacity_purchases
  FOR EACH ROW
  EXECUTE PROCEDURE public.handle_updated_at();

-- ── 2. Atomic confirmation RPC: process_capacity_purchase_success ────────────

CREATE OR REPLACE FUNCTION public.process_capacity_purchase_success(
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
  v_purchase            record;
  v_actual_paystack_fee integer;
  v_net_crenelle        integer;
  v_new_purchased_seats integer;
BEGIN
  SELECT *
  INTO v_purchase
  FROM public.event_capacity_purchases
  WHERE paystack_reference = p_reference
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'outcome', 'not_found',
      'message', 'No capacity purchase found for reference'
    );
  END IF;

  IF v_purchase.status = 'paid' THEN
    RETURN jsonb_build_object(
      'outcome', 'already_processed',
      'event_id', v_purchase.event_id,
      'seats_added', v_purchase.seats_added
    );
  END IF;

  IF p_amount_kobo < v_purchase.amount_kobo THEN
    UPDATE public.event_capacity_purchases
    SET
      status              = 'failed',
      webhook_received_at = now()
    WHERE id = v_purchase.id;

    RETURN jsonb_build_object(
      'outcome', 'amount_mismatch',
      'expected', v_purchase.amount_kobo,
      'received', p_amount_kobo
    );
  END IF;

  v_actual_paystack_fee := COALESCE(
    p_paystack_fee_kobo,
    v_purchase.estimated_paystack_fee_kobo,
    0
  );
  v_net_crenelle := v_purchase.amount_kobo - v_actual_paystack_fee;

  UPDATE public.event_capacity_purchases
  SET
    status                    = 'paid',
    paystack_transaction_id   = p_paystack_transaction_id,
    paystack_channel          = p_channel,
    paid_at                   = COALESCE(p_paid_at, now()),
    webhook_received_at       = now(),
    actual_paystack_fee_kobo  = v_actual_paystack_fee,
    net_crenelle_revenue_kobo = v_net_crenelle
  WHERE id = v_purchase.id;

  UPDATE public.events
  SET
    purchased_free_seats = COALESCE(purchased_free_seats, 0) + v_purchase.seats_added,
    updated_at           = now()
  WHERE id = v_purchase.event_id
  RETURNING purchased_free_seats INTO v_new_purchased_seats;

  RETURN jsonb_build_object(
    'outcome', 'credited',
    'purchase_id', v_purchase.id,
    'event_id', v_purchase.event_id,
    'seats_added', v_purchase.seats_added,
    'new_purchased_free_seats', v_new_purchased_seats
  );
END;
$$;

REVOKE ALL ON FUNCTION public.process_capacity_purchase_success(text, bigint, text, timestamptz, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.process_capacity_purchase_success(text, bigint, text, timestamptz, integer, integer) TO service_role;

-- ── 3. Atomic refund RPC: process_capacity_purchase_refund ───────────────────

CREATE OR REPLACE FUNCTION public.process_capacity_purchase_refund(p_reference text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_purchase            record;
  v_new_purchased_seats integer;
BEGIN
  SELECT *
  INTO v_purchase
  FROM public.event_capacity_purchases
  WHERE paystack_reference = p_reference
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'not_found');
  END IF;

  IF v_purchase.status = 'refunded' THEN
    RETURN jsonb_build_object('outcome', 'already_refunded', 'event_id', v_purchase.event_id);
  END IF;

  UPDATE public.event_capacity_purchases
  SET
    status              = 'refunded',
    webhook_received_at = now()
  WHERE id = v_purchase.id;

  IF v_purchase.status = 'paid' THEN
    UPDATE public.events
    SET
      purchased_free_seats = GREATEST(0, COALESCE(purchased_free_seats, 0) - v_purchase.seats_added),
      updated_at           = now()
    WHERE id = v_purchase.event_id
    RETURNING purchased_free_seats INTO v_new_purchased_seats;
  END IF;

  RETURN jsonb_build_object(
    'outcome', 'refunded',
    'event_id', v_purchase.event_id,
    'new_purchased_free_seats', v_new_purchased_seats
  );
END;
$$;

REVOKE ALL ON FUNCTION public.process_capacity_purchase_refund(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.process_capacity_purchase_refund(text) TO service_role;

COMMIT;
