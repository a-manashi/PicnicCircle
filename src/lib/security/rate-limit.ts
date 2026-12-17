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
 * Falls open only when RATE_LIMIT_FAIL_OPEN=true (never default in production).
 */
export async function checkSharedRateLimit(
  action: RateLimitAction,
  ip: string,
  subject?: string
): Promise<{ allowed: boolean; bucketKey: string }> {
  const { limit, windowSeconds } = readConfig(action)
  const bucketKey = buildRateLimitBucketKey(action, ip, subject)

  try {
    const admin = createAdminClient()
    const { data, error } = await admin.rpc('check_rate_limit', {
      p_bucket_key: bucketKey,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    })

    if (error) {
      console.error('Rate limit check failed:', error.message)
      if (process.env.RATE_LIMIT_FAIL_OPEN === 'true') {
        return { allowed: true, bucketKey }
      }
      return { allowed: false, bucketKey }
    }

    return { allowed: Boolean(data), bucketKey }
  } catch (err) {
    console.error('Rate limit check threw:', err)
    if (process.env.RATE_LIMIT_FAIL_OPEN === 'true') {
      return { allowed: true, bucketKey }
    }
    return { allowed: false, bucketKey }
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
