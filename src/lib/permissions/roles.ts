import type { FamilyRole, UserRole } from '@/lib/supabase/types'

const ROLE_RANK: Record<UserRole, number> = {
  MEMBER: 1,
  PICNIC_ADMIN: 2,
  SUPER_ADMIN: 3,
}

export function hasRole(roles: UserRole[], role: UserRole): boolean {
  return roles.includes(role)
}

export function hasAnyRole(roles: UserRole[], required: UserRole[]): boolean {
  return required.some((role) => roles.includes(role))
}

export function isSuperAdmin(roles: UserRole[]): boolean {
  return hasRole(roles, 'SUPER_ADMIN')
}

export function isPicnicAdmin(roles: UserRole[]): boolean {
  return hasAnyRole(roles, ['SUPER_ADMIN', 'PICNIC_ADMIN'])
}

export function canManageUsers(roles: UserRole[]): boolean {
  return isSuperAdmin(roles)
}

export function canManagePicnics(roles: UserRole[]): boolean {
  return isPicnicAdmin(roles)
}

export function highestRole(roles: UserRole[]): UserRole | null {
  if (roles.length === 0) return null
  return roles.reduce((best, current) =>
    ROLE_RANK[current] > ROLE_RANK[best] ? current : best
  )
}

export function isFamilyHead(familyRole: FamilyRole | string | null | undefined): boolean {
  return String(familyRole).toUpperCase() === 'HEAD'
}

export function canInviteMembers(params: {
  platformRoles: UserRole[]
  isFamilyHead: boolean
}): boolean {
  if (isSuperAdmin(params.platformRoles) || isPicnicAdmin(params.platformRoles)) {
    return true
  }
  return params.isFamilyHead
}

/** Financial rows are scoped to family/picnic membership — never public. */
export function canAccessFinancialData(params: {
  platformRoles: UserRole[]
  isFamilyMember: boolean
  isPicnicAdmin: boolean
}): boolean {
  if (isSuperAdmin(params.platformRoles)) return true
  if (params.isPicnicAdmin) return true
  return params.isFamilyMember
}
