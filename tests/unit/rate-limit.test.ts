import { describe, expect, it } from 'vitest'
import {
  buildRateLimitBucketKey,
  evaluateRateLimitCount,
  RATE_LIMIT_DEFAULTS,
} from '@/lib/security/rate-limit'

describe('rate limit helpers', () => {
  it('builds stable bucket keys', () => {
    expect(buildRateLimitBucketKey('auth.signin', '1.2.3.4', 'Ada@Example.com')).toBe(
      'auth.signin:1.2.3.4:ada@example.com'
    )
  })

  it('evaluates count against limit', () => {
    expect(evaluateRateLimitCount(5, 10)).toBe(true)
    expect(evaluateRateLimitCount(11, 10)).toBe(false)
  })

  it('defines production defaults for sensitive auth actions', () => {
    expect(RATE_LIMIT_DEFAULTS['auth.signin'].limit).toBeGreaterThan(0)
    expect(RATE_LIMIT_DEFAULTS['auth.signup'].windowSeconds).toBeGreaterThan(0)
    expect(RATE_LIMIT_DEFAULTS['auth.accept-invitation'].limit).toBeGreaterThan(0)
    expect(RATE_LIMIT_DEFAULTS['admin.bootstrap'].limit).toBeGreaterThan(0)
  })
})
