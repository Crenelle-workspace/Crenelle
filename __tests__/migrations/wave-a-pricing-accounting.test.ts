import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const MIGRATIONS_DIR = join(__dirname, '..', '..', 'supabase', 'migrations')

function normalize(sql: string): string {
  return sql
    .replace(/--.*$/gm, '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
}

describe('migration 058 — pricing snapshots, anti-spoofing, and separated accounting', () => {
  const raw = readFileSync(join(MIGRATIONS_DIR, '058_pricing_snapshots_and_accounting.sql'), 'utf8')
  const sql = normalize(raw)

  it('adds event pricing snapshot columns and grandfathers legacy events', () => {
    expect(sql).toContain('add column if not exists pricing_version')
    expect(sql).toContain('add column if not exists platform_fee_cap_kobo')
    expect(sql).toContain("pricing_version = 'legacy_grandfathered'")
  })

  it('enforces pricing snapshot immutability on BOTH INSERT and UPDATE for non-service roles without current_user pitfall', () => {
    expect(sql).toContain('create or replace function public.enforce_event_pricing_snapshot')
    expect(sql).toContain('before insert or update on public.events')
    expect(sql).toContain('select auth.role()')
    expect(sql).toContain("session_user in ('postgres', 'supabase_admin')")
    expect(sql).not.toContain('current_user')
    expect(sql).toContain("if tg_op = 'insert' then")
    expect(sql).toContain("if tg_op = 'update' then")
    expect(sql).toContain('new.purchased_free_seats := 0')
  })

  it('adds separated payment accounting fields, avoids cross-row webhook join, and preserves process_charge_success error contract', () => {
    expect(sql).toContain('add column if not exists ticket_value_kobo')
    expect(sql).toContain('add column if not exists gross_checkout_surcharge_kobo')
    expect(sql).toContain('add column if not exists actual_paystack_fee_kobo')
    expect(sql).toContain('add column if not exists net_crenelle_revenue_kobo integer')
    expect(sql).toContain('where lcw.paystack_reference = p.paystack_reference;')
    expect(sql).not.toContain('or not exists')
    expect(sql).toContain('organiser_amount_kobo = v_organiser_payout')
    expect(sql).toContain('create or replace function public.process_charge_success')
    expect(sql).toContain('p_paystack_fee_kobo integer default null')
    expect(sql).toContain('when raise_exception then')
    expect(sql).not.toContain('when others then')
    expect(sql).toContain('grant execute on function public.process_charge_success(text, bigint, text, timestamptz, integer, integer) to service_role')
  })

  it('recreates revenue views with security_invoker = true and events.name', () => {
    expect(sql).toContain('create or replace view public.v_monthly_revenue with (security_invoker = true)')
    expect(sql).toContain('create or replace view public.v_event_revenue with (security_invoker = true)')
    expect(sql).toContain('e.name as event_title')
    expect(sql).not.toContain('e.title')
  })
})

describe('migration 059 — subaccount publish and paid-tier guard', () => {
  const raw = readFileSync(join(MIGRATIONS_DIR, '059_subaccount_publish_guard.sql'), 'utf8')
  const sql = normalize(raw)

  it('guards draft->published/live and paid tiers on published events without FOR UPDATE deadlocks or authenticated RPC leak', () => {
    expect(sql).toContain('create or replace function public.organizer_has_verified_subaccount')
    expect(sql).toContain('grant execute on function public.organizer_has_verified_subaccount(uuid) to service_role')
    expect(sql).not.toContain('to authenticated')
    expect(sql).toContain("if old.status = 'draft' and new.status in ('published', 'live') then")
    expect(sql).toContain('before update on public.events')
    expect(sql).toContain('before insert or update on public.ticket_tiers')
    expect(sql).toContain("raise exception 'paid_event_requires_subaccount'")
    expect(sql).not.toContain('for update')
  })
})
