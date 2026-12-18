import { createAdminClient } from '@/lib/supabase/admin'
import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

export type RateLimitAction =
  | 'auth.signin'
  | 'auth.signup'
  | 'auth.reset-password'
  | 'auth.request-password-reset'
  | 'auth.accept-invitation'
  | 'invitations.create'
  | 'admin.bootstrap'
  | 'registrations.create'
  | 'registrations.list'
  | 'registrations.update'
  | 'registrations.cancel'
  | 'registrations.confirm'
  | 'registrations.add_participant'
  | 'registrations.remove_participant'
  | 'attendance.check_in'
  | 'attendance.check_out'

export interface RateLimitConfig {
  limit: number
  windowSeconds: number
}

/** Defaults are intentionally conservative; override via env (see docs). */
export const RATE_LIMIT_DEFAULTS: Record<RateLimitAction, RateLimitConfig> = {
  'auth.signin': { limit: 10, windowSeconds: 60 * 15 },
  'auth.signup': { limit: 5, windowSeconds: 60 * 60 },
  'auth.reset-password': { limit: 5, windowSeconds: 60 * 60 },
  'auth.request-password-reset': { limit: 5, windowSeconds: 60 * 60 },
  'auth.accept-invitation': { limit: 10, windowSeconds: 60 * 60 },
  'invitations.create': { limit: 20, windowSeconds: 60 * 60 },
  'admin.bootstrap': { limit: 5, windowSeconds: 60 * 60 },
  'registrations.create': { limit: 20, windowSeconds: 60 * 60 },
  'registrations.list': { limit: 100, windowSeconds: 60 * 5 },
  'registrations.update': { limit: 20, windowSeconds: 60 * 60 },
  'registrations.cancel': { limit: 10, windowSeconds: 60 * 60 },
  'registrations.confirm': { limit: 10, windowSeconds: 60 * 60 },
  'registrations.add_participant': { limit: 30, windowSeconds: 60 * 60 },
  'registrations.remove_participant': { limit: 30, windowSeconds: 60 * 60 },
  'attendance.check_in': { limit: 50, windowSeconds: 60 * 10 },
  'attendance.check_out': { limit: 50, windowSeconds: 60 * 10 },
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown'
  }
  return request.headers.get('x-real-ip') || 'unknown'
}

function readConfig(action: RateLimitAction): RateLimitConfig {
  const envLimit = process.env[`RATE_LIMIT_${action.replace(/\./g, '_').toUpperCase()}_LIMIT`]
  const envWindow = process.env[`RATE_LIMIT_${action.replace(/\./g, '_').toUpperCase()}_WINDOW_SECONDS`]
  const defaults = RATE_LIMIT_DEFAULTS[action]

  return {
    limit: envLimit ? Number(envLimit) : defaults.limit,
    windowSeconds: envWindow ? Number(envWindow) : defaults.windowSeconds,
  }
}

export function buildRateLimitBucketKey(
  action: RateLimitAction,
  ip: string,
  subject?: string
): string {
  const normalizedSubject = subject?.trim().toLowerCase() || 'anon'
  return `${action}:${ip}:${normalizedSubject}`
}

/**
 * Shared rate limiting via Supabase RPC (Postgres-backed).
 * Default is fail-closed (deny on error). Operators can opt into fail-open
 * by setting RATE_LIMIT_FAIL_OPEN=true in the environment.
 */
export async function checkSharedRateLimit(
  action: RateLimitAction,
  ip: string,
  subject?: string
): Promise<{ allowed: boolean; bucketKey: string }> {
  const { limit, windowSeconds } = readConfig(action)
  const bucketKey = buildRateLimitBucketKey(action, ip, subject)

  // Fail-closed by default: RATE_LIMIT_FAIL_OPEN must be explicitly 'true' to allow fail-open
  const failOpen = process.env.RATE_LIMIT_FAIL_OPEN === 'true'

  try {
    const admin = createAdminClient()
    const { data, error } = await admin.rpc('check_rate_limit', {
      p_bucket_key: bucketKey,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    })

    if (error) {
      console.error('Rate limit check failed:', error.message)
      return { allowed: failOpen, bucketKey }
    }

    return { allowed: Boolean(data), bucketKey }
  } catch (err) {
    console.error('Rate limit check threw:', err)
    return { allowed: failOpen, bucketKey }
  }
}

export async function enforceRateLimit(
  request: NextRequest,
  action: RateLimitAction,
  subject?: string
): Promise<NextResponse | null> {
  const ip = getClientIp(request)
  const { allowed } = await checkSharedRateLimit(action, ip, subject)

  if (allowed) {
    return null
  }

  return NextResponse.json(
    { error: { form: ['Too many requests. Please try again later.'] } },
    {
      status: 429,
      headers: {
        'Retry-After': String(readConfig(action).windowSeconds),
      },
    }
  )
}

/** Pure helper for unit tests / local policy evaluation. */
export function evaluateRateLimitCount(
  hitCount: number,
  limit: number
): boolean {
  return hitCount <= limit
}
