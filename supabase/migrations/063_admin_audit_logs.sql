-- ============================================================
-- Crenelle — Admin Console Audit Log & Pricing Settings Trigger
-- Migration: 063_admin_audit_logs.sql
-- ============================================================
--
-- Adds:
--   1. public.admin_audit_logs — immutable append-only trail of every
--      administrative mutation performed from the /admin console.
--   2. updated_at trigger on public.platform_pricing_settings.
--
-- Security:
--   • RLS enabled on public.admin_audit_logs with NO anon/authenticated
--     policies. Strictly service_role access only.
-- ============================================================

BEGIN;

-- ── 1. admin_audit_logs ───────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id  uuid        NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  admin_email    text        NOT NULL,
  action         text        NOT NULL,
  target_type    text        NOT NULL,
  target_id      text,
  target_label   text,
  reason         text,
  metadata       jsonb       NOT NULL DEFAULT '{}'::jsonb,
  ip_address     text,
  created_at     timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.admin_audit_logs IS
  'Immutable audit trail of all admin console mutations. Service-role only.';

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx
  ON public.admin_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS admin_audit_logs_action_idx
  ON public.admin_audit_logs (action);

CREATE INDEX IF NOT EXISTS admin_audit_logs_target_idx
  ON public.admin_audit_logs (target_type, target_id);

CREATE INDEX IF NOT EXISTS admin_audit_logs_admin_user_idx
  ON public.admin_audit_logs (admin_user_id);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- ── 2. updated_at trigger on platform_pricing_settings ──────────

DROP TRIGGER IF EXISTS platform_pricing_settings_updated_at ON public.platform_pricing_settings;
CREATE TRIGGER platform_pricing_settings_updated_at
  BEFORE UPDATE ON public.platform_pricing_settings
  FOR EACH ROW EXECUTE PROCEDURE public.handle_updated_at();

COMMIT;
