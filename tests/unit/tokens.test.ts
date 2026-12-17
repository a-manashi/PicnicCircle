import { describe, expect, it } from 'vitest'
import {
  generateInvitationToken,
  hashInvitationToken,
  verifyInvitationToken,
} from '@/lib/security/tokens'

describe('invitation tokens', () => {
  it('generates high-entropy hex tokens', () => {
    const token = generateInvitationToken()
    expect(token).toMatch(/^[a-f0-9]{64}$/)
    expect(generateInvitationToken()).not.toEqual(token)
  })

  it('hashes deterministically and verifies', () => {
    const raw = generateInvitationToken()
    const hash = hashInvitationToken(raw)
    expect(hash).toMatch(/^[a-f0-9]{64}$/)
    expect(hashInvitationToken(raw)).toEqual(hash)
    expect(verifyInvitationToken(raw, hash)).toBe(true)
    expect(verifyInvitationToken('tampered', hash)).toBe(false)
  })

  it('never returns the raw token from the hash', () => {
    const raw = generateInvitationToken()
    const hash = hashInvitationToken(raw)
    expect(hash).not.toEqual(raw)
  })
})
