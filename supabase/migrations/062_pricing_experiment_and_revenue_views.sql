-- ============================================================
-- Crenelle — 90-Day / 10-Event Pricing Experiment Telemetry View
-- Migration: 062_pricing_experiment_and_revenue_views.sql
-- ============================================================
--
-- Tracks the rollout evaluation criteria from the Pricing Strategy:
--   - Number of v2_2026 events created
--   - Number of v2_2026 events that have crossed 100 confirmed access seats
--     (review threshold: >= 10 events AND >= 90 days)
--   - Capacity blocks sold and net capacity revenue
-- ============================================================

BEGIN;

CREATE OR REPLACE VIEW public.v_pricing_experiment_metrics
  WITH (security_invoker = true)
AS
WITH event_seat_totals AS (
  SELECT
    e.id AS event_id,
    e.pricing_version,
    e.included_free_seats,
    e.purchased_free_seats,
    COALESCE(SUM(GREATEST(1, i.party_size)), 0)::bigint AS total_access_seats,
    COALESCE(
      SUM(
        CASE
          WHEN i.payment_status IS DISTINCT FROM 'paid' OR COALESCE(i.amount_paid_kobo, 0) <= 0
            THEN GREATEST(1, i.party_size)
          ELSE 0
        END
      ),
      0
    )::bigint AS free_access_seats
  FROM public.events e
  LEFT JOIN public.invitations i
    ON i.event_id = e.id
   AND i.status NOT IN ('cancelled', 'expired')
  GROUP BY e.id, e.pricing_version, e.included_free_seats, e.purchased_free_seats
),
capacity_totals AS (
  SELECT
    COALESCE(SUM(blocks_purchased), 0)::bigint AS total_blocks_sold,
    COALESCE(SUM(seats_added), 0)::bigint AS total_extra_seats_sold,
    COALESCE(SUM(amount_kobo), 0)::bigint AS capacity_gross_kobo,
    COALESCE(SUM(COALESCE(actual_paystack_fee_kobo, estimated_paystack_fee_kobo, 0)), 0)::bigint AS capacity_paystack_fees_kobo,
    COALESCE(SUM(COALESCE(net_crenelle_revenue_kobo, amount_kobo - COALESCE(actual_paystack_fee_kobo, estimated_paystack_fee_kobo, 0))), 0)::bigint AS capacity_net_revenue_kobo
  FROM public.event_capacity_purchases
  WHERE status = 'paid'
)
SELECT
  COUNT(*) FILTER (WHERE est.pricing_version = 'v2_2026')::bigint AS v2_events_count,
  COUNT(*) FILTER (WHERE est.pricing_version = 'v2_2026' AND est.total_access_seats > 100)::bigint AS v2_events_over_100_seats,
  COUNT(*) FILTER (WHERE est.pricing_version = 'v2_2026' AND est.free_access_seats > 100)::bigint AS v2_events_over_100_free_seats,
  COUNT(*) FILTER (WHERE est.purchased_free_seats > 0)::bigint AS events_with_purchased_capacity,
  ct.total_blocks_sold,
  ct.total_extra_seats_sold,
  ct.capacity_gross_kobo,
  ct.capacity_paystack_fees_kobo,
  ct.capacity_net_revenue_kobo
FROM event_seat_totals est
CROSS JOIN capacity_totals ct
GROUP BY
  ct.total_blocks_sold,
  ct.total_extra_seats_sold,
  ct.capacity_gross_kobo,
  ct.capacity_paystack_fees_kobo,
  ct.capacity_net_revenue_kobo;

COMMENT ON VIEW public.v_pricing_experiment_metrics IS
  'Rollout evaluation metrics tracking v2_2026 events crossing 100 confirmed access seats and capacity block conversions.';

COMMIT;
