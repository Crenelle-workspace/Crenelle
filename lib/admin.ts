import 'server-only'
import { redirect } from 'next/navigation'
import { NextResponse, type NextRequest } from 'next/server'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import * as Sentry from '@sentry/nextjs'

/**
 * lib/admin.ts
 *
 * Single source of truth for the admin access gate and admin audit logging.
 */

/** Parse ADMIN_EMAILS ("a@x.com,b@y.com") into a lowercased, trimmed list. */
export function adminAllowlist(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
}

/** True if the given email is on the admin allowlist. */
export function isAdminEmail(email: string | null | undefined): boolean {
  const normalized = (email ?? '').toLowerCase()
  return normalized.length > 0 && adminAllowlist().includes(normalized)
}

/**
 * Server-side admin gate for Server Components / Layouts.
 * Redirects unauthenticated users to /login and non-admins to /.
 * Uses getUser() (validated against Supabase Auth) — never getSession().
 */
export async function requireAdmin(): Promise<User> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')
  if (!isAdminEmail(user.email)) redirect('/')

  return user
}

/**
 * Server-side admin gate for Route Handlers (`/api/admin/**`).
 * Returns `{ user, errorResponse: null }` on success, or `{ user: null, errorResponse }` (401/403).
 */
export async function requireAdminApi(): Promise<
  | { user: User; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    }
  }

  if (!isAdminEmail(user.email)) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    }
  }

  return { user, errorResponse: null }
}

/**
 * Extract client IP address from request headers (best-effort for audit logs).
 */
export function extractRequestIp(request?: Request | NextRequest): string | null {
  if (!request) return null
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = request.headers.get('x-real-ip')?.trim()
  return realIp || null
}

export interface LogAdminActionParams {
  adminUser: User
  action: string
  targetType: string
  targetId?: string | null
  targetLabel?: string | null
  reason?: string | null
  metadata?: Record<string, unknown>
  request?: Request | NextRequest
}

/**
 * Append an immutable entry to `public.admin_audit_logs`.
 * Callers MUST `await` this call so serverless functions do not freeze early.
 * Gracefully catches DB errors (e.g. if migration 063 hasn't been applied yet)
 * while reporting to Sentry/stderr.
 */
export async function logAdminAction({
  adminUser,
  action,
  targetType,
  targetId = null,
  targetLabel = null,
  reason = null,
  metadata = {},
  request,
}: LogAdminActionParams): Promise<void> {
  try {
    const admin = createAdminClient()
    const { error } = await admin.from('admin_audit_logs').insert({
      admin_user_id: adminUser.id,
      admin_email: adminUser.email ?? 'unknown',
      action,
      target_type: targetType,
      target_id: targetId,
      target_label: targetLabel,
      reason,
      metadata,
      ip_address: extractRequestIp(request),
    })

    if (error) {
      console.error('[admin-audit] failed to record audit log:', error)
      Sentry.captureException(error, {
        extra: { action, targetType, targetId, context: 'logAdminAction' },
      })
    }
  } catch (err) {
    console.error('[admin-audit] unexpected error logging action:', err)
    Sentry.captureException(err, {
      extra: { action, targetType, targetId, context: 'logAdminAction_catch' },
    })
  }
}

/**
 * Paginate through `supabase.auth.admin.listUsers` up to `maxUsers` (default 5000).
 */
export async function listAllAuthUsers(
  admin: ReturnType<typeof createAdminClient>,
  maxUsers: number = 5000
): Promise<User[]> {
  const allUsers: User[] = []
  let page = 1
  const perPage = 1000

  while (allUsers.length < maxUsers) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage })
    if (error) {
      console.error('[admin] listAllAuthUsers error:', error)
      break
    }
    const batch = data?.users ?? []
    allUsers.push(...batch)
    if (batch.length < perPage) break
    page += 1
  }

  return allUsers.slice(0, maxUsers)
}
