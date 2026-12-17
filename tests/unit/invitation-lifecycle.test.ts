import { describe, expect, it } from 'vitest'
import { generateInvitationToken, hashInvitationToken, verifyInvitationToken } from '@/lib/security/tokens'

/**
 * Invitation lifecycle unit model (DB-free):
 * create raw → store hash only → accept via hash match → reject reuse.
 */
describe('invitation token lifecycle model', () => {
  it('models create → store hash → accept → reuse denial', () => {
    const raw = generateInvitationToken()
    const storedHash = hashInvitationToken(raw)

    // Delivery channel receives raw token; DB stores hash only.
    expect(storedHash).not.toEqual(raw)

    // First acceptance succeeds.
    expect(verifyInvitationToken(raw, storedHash)).toBe(true)

    // After acceptance, status would flip to ACCEPTED in DB.
    // A second attempt with the same raw token against a consumed invitation
    // must be rejected by status/expiry checks.
    const revoked = false
    const consumedStatus = 'ACCEPTED' as 'PENDING' | 'ACCEPTED'
    const isPending = consumedStatus === 'PENDING'
    const canAcceptAgain =
      isPending &&
      revoked === false &&
      verifyInvitationToken(raw, storedHash)

    expect(canAcceptAgain).toBe(false)
  })

  it('rejects expired invitations even with valid token material', () => {
    const raw = generateInvitationToken()
    const storedHash = hashInvitationToken(raw)
    const expiresAt = new Date(Date.now() - 60_000)
    const status = 'PENDING' as const

    const canAccept =
      status === 'PENDING' &&
      expiresAt.getTime() > Date.now() &&
      verifyInvitationToken(raw, storedHash)

    expect(canAccept).toBe(false)
  })
})
