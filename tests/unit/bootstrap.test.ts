import { afterEach, describe, expect, it } from 'vitest'
import {
  BOOTSTRAP_SECRET_ENV,
  canBootstrapSuperAdmin,
  isBootstrapSecretConfigured,
  isForbiddenSelfPromotion,
  verifyBootstrapSecret,
} from '@/lib/security/bootstrap'

describe('SUPER_ADMIN bootstrap authorization', () => {
  afterEach(() => {
    delete process.env[BOOTSTRAP_SECRET_ENV]
  })

  it('requires configured secret of sufficient length', () => {
    expect(isBootstrapSecretConfigured()).toBe(false)
    process.env[BOOTSTRAP_SECRET_ENV] = 'short'
    expect(isBootstrapSecretConfigured()).toBe(false)
    process.env[BOOTSTRAP_SECRET_ENV] = 'x'.repeat(32)
    expect(isBootstrapSecretConfigured()).toBe(true)
  })

  it('verifies bootstrap secret without leaking timing-friendly mismatches', () => {
    process.env[BOOTSTRAP_SECRET_ENV] = 'y'.repeat(32)
    expect(verifyBootstrapSecret('y'.repeat(32))).toBe(true)
    expect(verifyBootstrapSecret('z'.repeat(32))).toBe(false)
    expect(verifyBootstrapSecret(null)).toBe(false)
  })

  it('blocks unauthenticated, invalid secret, and repeat bootstrap', () => {
    expect(
      canBootstrapSuperAdmin({
        isAuthenticated: false,
        secretValid: true,
        existingSuperAdminCount: 0,
        alreadyBootstrapped: false,
      }).ok
    ).toBe(false)

    expect(
      canBootstrapSuperAdmin({
        isAuthenticated: true,
        secretValid: false,
        existingSuperAdminCount: 0,
        alreadyBootstrapped: false,
      }).ok
    ).toBe(false)

    expect(
      canBootstrapSuperAdmin({
        isAuthenticated: true,
        secretValid: true,
        existingSuperAdminCount: 1,
        alreadyBootstrapped: false,
      }).ok
    ).toBe(false)

    expect(
      canBootstrapSuperAdmin({
        isAuthenticated: true,
        secretValid: true,
        existingSuperAdminCount: 0,
        alreadyBootstrapped: true,
      }).ok
    ).toBe(false)

    expect(
      canBootstrapSuperAdmin({
        isAuthenticated: true,
        secretValid: true,
        existingSuperAdminCount: 0,
        alreadyBootstrapped: false,
      })
    ).toEqual({ ok: true })
  })

  it('blocks self-promotion through ordinary updates', () => {
    expect(isForbiddenSelfPromotion(['SUPER_ADMIN'], false)).toBe(true)
    expect(isForbiddenSelfPromotion(['PICNIC_ADMIN'], false)).toBe(true)
    expect(isForbiddenSelfPromotion(['SUPER_ADMIN'], true)).toBe(false)
    expect(isForbiddenSelfPromotion(undefined, false)).toBe(false)
  })
})
