import { createHash, randomBytes, timingSafeEqual } from 'crypto'

const TOKEN_BYTES = 32

/** Generate a cryptographically secure invitation token (raw, for delivery only). */
export function generateInvitationToken(): string {
  return randomBytes(TOKEN_BYTES).toString('hex')
}

/** Hash a raw invitation token for storage and lookup. */
export function hashInvitationToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex')
}

/** Constant-time compare of two hex digests. */
export function secureTokenEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) {
    return false
  }
  return timingSafeEqual(bufA, bufB)
}

export function verifyInvitationToken(rawToken: string, storedHash: string): boolean {
  return secureTokenEquals(hashInvitationToken(rawToken), storedHash)
}
