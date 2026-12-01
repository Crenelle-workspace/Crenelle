import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

describe('migration 063 — admin_audit_logs', () => {
  const sqlPath = join(
    __dirname,
    '..',
    '..',
    'supabase',
    'migrations',
    '063_admin_audit_logs.sql'
  )
  const sql = readFileSync(sqlPath, 'utf8').replace(/\s+/g, ' ').toLowerCase()

  it('creates public.admin_audit_logs and enables RLS', () => {
    expect(sql).toContain('create table if not exists public.admin_audit_logs')
    expect(sql).toContain('alter table public.admin_audit_logs enable row level security')
  })

  it('never creates anon or authenticated policies on admin_audit_logs', () => {
    expect(sql).not.toMatch(/create policy .* on public\.admin_audit_logs/)
  })
})
