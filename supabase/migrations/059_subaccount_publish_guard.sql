-- ============================================================
-- Crenelle — Subaccount Publish & Paid-Tier Guard
-- Migration: 059_subaccount_publish_guard.sql
-- ============================================================
--
-- Prevents paid events from being published (or paid tiers from
-- being added to already-published/live events) unless the event
-- organiser has a verified Paystack subaccount.
--
-- Deadlock safety: neither trigger takes FOR UPDATE locks across
-- events <-> ticket_tiers.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.organizer_has_verified_subaccount(p_organizer_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organizer_payment_settings ops
    WHERE ops.organizer_id = p_organizer_id
      AND ops.paystack_subaccount_code IS NOT NULL
      AND ops.is_verified = true
  );
$$;

REVOKE ALL ON FUNCTION public.organizer_has_verified_subaccount(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.organizer_has_verified_subaccount(uuid) TO service_role;

-- ── 1. Guard publishing / going live on draft events with paid tiers ─────

CREATE OR REPLACE FUNCTION public.guard_paid_event_publish()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_has_paid_tier boolean;
BEGIN
  -- Restrict to transitions out of 'draft' so pre-existing already-published
  -- legacy events are never blocked from transitioning published -> live for gate scanning.
  IF OLD.status = 'draft' AND NEW.status IN ('published', 'live') THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.ticket_tiers tt
      WHERE tt.event_id = NEW.id
        AND tt.deleted_at IS NULL
        AND tt.price > 0
    )
    INTO v_has_paid_tier;

    IF v_has_paid_tier AND NOT public.organizer_has_verified_subaccount(NEW.organizer_id) THEN
      RAISE EXCEPTION 'PAID_EVENT_REQUIRES_SUBACCOUNT'
        USING DETAIL = 'Connect and verify a payout bank account before publishing an event with paid tickets.',
              ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_paid_event_publish ON public.events;
CREATE TRIGGER trg_guard_paid_event_publish
  BEFORE UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_paid_event_publish();

-- ── 2. Guard adding/activating paid tiers on published/live events ──────

CREATE OR REPLACE FUNCTION public.guard_paid_tier_on_published_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event record;
BEGIN
  IF NEW.deleted_at IS NULL AND NEW.price > 0 THEN
    SELECT status, organizer_id
    INTO v_event
    FROM public.events
    WHERE id = NEW.event_id;

    IF FOUND AND v_event.status IN ('published', 'live') THEN
      IF NOT public.organizer_has_verified_subaccount(v_event.organizer_id) THEN
        RAISE EXCEPTION 'PAID_EVENT_REQUIRES_SUBACCOUNT'
          USING DETAIL = 'Connect and verify a payout bank account before adding paid tickets to a published event.',
                ERRCODE = 'P0001';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_paid_tier_on_published_event ON public.ticket_tiers;
CREATE TRIGGER trg_guard_paid_tier_on_published_event
  BEFORE INSERT OR UPDATE ON public.ticket_tiers
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_paid_tier_on_published_event();

COMMIT;
