import { createHash, timingSafeEqual } from 'crypto'
import type { UserRole } from '@/lib/supabase/types'

export const BOOTSTRAP_SECRET_ENV = 'BOOTSTRAP_SUPER_ADMIN_SECRET'

export function isBootstrapSecretConfigured(): boolean {
  const secret = process.env[BOOTSTRAP_SECRET_ENV]
  return Boolean(secret && secret.length >= 32)
}

export function verifyBootstrapSecret(provided: string | null | undefined): boolean {
  const expected = process.env[BOOTSTRAP_SECRET_ENV]
  if (!expected || !provided) {
    return false
  }

  const expectedHash = createHash('sha256').update(expected, 'utf8').digest()
  const providedHash = createHash('sha256').update(provided, 'utf8').digest()

  if (expectedHash.length !== providedHash.length) {
    return false
  }

  return timingSafeEqual(expectedHash, providedHash)
}

export function canBootstrapSuperAdmin(params: {
  isAuthenticated: boolean
  secretValid: boolean
  existingSuperAdminCount: number
  alreadyBootstrapped: boolean
}): { ok: true } | { ok: false; reason: string } {
  if (!params.isAuthenticated) {
    return { ok: false, reason: 'Authentication required' }
  }
  if (!params.secretValid) {
    return { ok: false, reason: 'Invalid bootstrap authorization' }
  }
  if (params.alreadyBootstrapped || params.existingSuperAdminCount > 0) {
    return { ok: false, reason: 'SUPER_ADMIN already bootstrapped' }
  }
  return { ok: true }
}

/** Ordinary profile/API updates must never accept platform role promotion. */
export function isForbiddenSelfPromotion(
  requestedRoles: UserRole[] | undefined,
  actorIsSuperAdmin: boolean
): boolean {
  if (!requestedRoles || requestedRoles.length === 0) {
    return false
  }
  if (actorIsSuperAdmin) {
    return false
  }
  return requestedRoles.includes('SUPER_ADMIN') || requestedRoles.includes('PICNIC_ADMIN')
}
