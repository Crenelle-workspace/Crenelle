import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

function readMigration(filename: string): string {
  const fullPath = path.join(process.cwd(), 'supabase', 'migrations', filename)
  return fs.readFileSync(fullPath, 'utf8')
}

function normalizeSql(sql: string): string {
  return sql
    .replace(/--.*$/gm, '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
}

describe('Wave B migrations (060, 061, 062)', () => {
  it('060 defines platform_pricing_settings, waitlist_reason, get_event_seat_usage auth guard, and deadlock-free trigger order', () => {
    const raw = readMigration('060_access_seat_engine_and_allowance_trigger.sql')
    const sql = normalizeSql(raw)

    // Effective-date control table
    expect(sql).toContain('create table if not exists public.platform_pricing_settings')
    expect(sql).toContain("'free_seat_limit_effective_at'")
    expect(sql).toContain("'v2_2026'")

    // Waitlist reason column
    expect(sql).toContain('add column if not exists waitlist_reason text')
    expect(sql).toContain("'registration_cap'")
    expect(sql).toContain("'free_seat_allowance'")

    // Central seat-usage RPC with owner / event_members / service_role auth guard
    expect(sql).toContain('create or replace function public.get_event_seat_usage(p_event_id uuid)')
    expect(sql).toContain('unauthorized_seat_usage_query')
    expect(sql).toContain('forbidden_seat_usage_query')
    expect(sql).toContain('revoke all on function public.get_event_seat_usage(uuid) from public')
    expect(sql).toContain('grant execute on function public.get_event_seat_usage(uuid) to authenticated, service_role')

    // Allowance trigger exempts cancelled/expired, paid tickets, and non-increasing UPDATEs (gate check-ins)
    expect(sql).toContain('create or replace function public.enforce_free_seat_allowance()')
    expect(sql).toContain("if new.status in ('cancelled', 'expired') then return new;")
    expect(sql).toContain("v_new_is_paid := (new.payment_status = 'paid' and coalesce(new.amount_paid_kobo, 0) > 0)")
    expect(sql).toContain("if tg_op = 'update' then")
    expect(sql).toContain("raise exception 'free_seat_allowance_exceeded'")

    // Canonical deadlock-free lock order: trigger_3 (events FOR UPDATE) before trigger_4 (ticket_tiers FOR UPDATE)
    const idx3 = sql.indexOf('create trigger trigger_3_enforce_free_seat_allowance')
    const idx4 = sql.indexOf('create trigger trigger_4_enforce_tier_capacity')
    expect(idx3).toBeGreaterThan(-1)
    expect(idx4).toBeGreaterThan(idx3)
  })

  it('061 defines event_capacity_purchases ledger and service_role-restricted atomic RPCs', () => {
    const raw = readMigration('061_capacity_block_purchases.sql')
    const sql = normalizeSql(raw)

    expect(sql).toContain('create table if not exists public.event_capacity_purchases')
    expect(sql).toContain('alter table public.event_capacity_purchases enable row level security')
    expect(sql).toContain('create or replace function public.process_capacity_purchase_success(')
    expect(sql).toContain('create or replace function public.process_capacity_purchase_refund(p_reference text)')

    // Security: service_role only
    expect(sql).toContain('revoke all on function public.process_capacity_purchase_success(text, bigint, text, timestamptz, integer, integer) from public')
    expect(sql).toContain('grant execute on function public.process_capacity_purchase_success(text, bigint, text, timestamptz, integer, integer) to service_role')
    expect(sql).toContain('revoke all on function public.process_capacity_purchase_refund(text) from public')
    expect(sql).toContain('grant execute on function public.process_capacity_purchase_refund(text) to service_role')

    // Amount mismatch protection
    expect(sql).toContain("'amount_mismatch'")
    expect(sql).toContain('purchased_free_seats = coalesce(purchased_free_seats, 0) + v_purchase.seats_added')
  })

  it('062 defines v_pricing_experiment_metrics with security_invoker = true', () => {
    const raw = readMigration('062_pricing_experiment_and_revenue_views.sql')
    const sql = normalizeSql(raw)

    expect(sql).toContain('create or replace view public.v_pricing_experiment_metrics with (security_invoker = true)')
    expect(sql).toContain('v2_events_over_100_seats')
    expect(sql).toContain('events_with_purchased_capacity')
    expect(sql).toContain('total_blocks_sold')
  })
})
