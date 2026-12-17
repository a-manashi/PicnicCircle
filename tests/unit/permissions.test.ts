import { describe, expect, it } from 'vitest'
import {
  canAccessFinancialData,
  canInviteMembers,
  canManageUsers,
  hasAnyRole,
  highestRole,
  isFamilyHead,
  isPicnicAdmin,
  isSuperAdmin,
} from '@/lib/permissions/roles'

describe('permission helpers', () => {
  it('detects platform roles', () => {
    expect(isSuperAdmin(['SUPER_ADMIN'])).toBe(true)
    expect(isPicnicAdmin(['PICNIC_ADMIN'])).toBe(true)
    expect(isPicnicAdmin(['MEMBER'])).toBe(false)
    expect(canManageUsers(['SUPER_ADMIN'])).toBe(true)
    expect(canManageUsers(['PICNIC_ADMIN'])).toBe(false)
  })

  it('computes highest role', () => {
    expect(highestRole(['MEMBER', 'PICNIC_ADMIN'])).toBe('PICNIC_ADMIN')
    expect(highestRole([])).toBeNull()
  })

  it('gates invitations by role or family head', () => {
    expect(
      canInviteMembers({ platformRoles: ['MEMBER'], isFamilyHead: true })
    ).toBe(true)
    expect(
      canInviteMembers({ platformRoles: ['MEMBER'], isFamilyHead: false })
    ).toBe(false)
    expect(
      canInviteMembers({ platformRoles: ['PICNIC_ADMIN'], isFamilyHead: false })
    ).toBe(true)
  })

  it('scopes financial access', () => {
    expect(
      canAccessFinancialData({
        platformRoles: ['MEMBER'],
        isFamilyMember: false,
        isPicnicAdmin: false,
      })
    ).toBe(false)
    expect(
      canAccessFinancialData({
        platformRoles: ['MEMBER'],
        isFamilyMember: true,
        isPicnicAdmin: false,
      })
    ).toBe(true)
    expect(isFamilyHead('HEAD')).toBe(true)
    expect(hasAnyRole(['MEMBER'], ['SUPER_ADMIN', 'MEMBER'])).toBe(true)
  })
})
