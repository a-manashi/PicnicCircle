import { createClient } from '@/lib/supabase/server'
import { UserRole } from '@/lib/supabase/types'

async function getSupabase() {
  return createClient()
}

export async function getUserRole(): Promise<UserRole | null> {
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return null

  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .order('role', { ascending: false })

  if (!roles || roles.length === 0) return 'MEMBER'

  // Return highest role
  const roleOrder: UserRole[] = ['SUPER_ADMIN', 'PICNIC_ADMIN', 'MEMBER']
  for (const role of roleOrder) {
    if (roles.some(r => r.role === role)) return role
  }

  return 'MEMBER'
}

export async function getUserRoles(): Promise<UserRole[]> {
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return []

  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  return roles?.map(r => r.role) || []
}

export async function hasRole(role: UserRole): Promise<boolean> {
  const roles = await getUserRoles()
  return roles.includes(role)
}

export async function hasAnyRole(roles: UserRole[]): Promise<boolean> {
  const userRoles = await getUserRoles()
  return roles.some(r => userRoles.includes(r))
}

export async function isSuperAdmin(): Promise<boolean> {
  return hasRole('SUPER_ADMIN')
}

export async function isPicnicAdmin(): Promise<boolean> {
  return hasAnyRole(['SUPER_ADMIN', 'PICNIC_ADMIN'])
}

export async function canManageUsers(): Promise<boolean> {
  return hasRole('SUPER_ADMIN')
}

export async function canManagePicnics(): Promise<boolean> {
  return hasAnyRole(['SUPER_ADMIN', 'PICNIC_ADMIN'])
}

export async function canManageFinances(picnicId?: string): Promise<boolean> {
  if (await hasRole('SUPER_ADMIN')) return true
  if (!picnicId) return false

  // Check if user is picnic admin
  if (await hasRole('PICNIC_ADMIN')) return true

  // Check if user created the picnic
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const { data: picnic } = await supabase
    .from('picnics')
    .select('created_by')
    .eq('id', picnicId)
    .single()

  return picnic?.created_by === user.id
}

export async function canManageFamily(familyId: string): Promise<boolean> {
  if (await hasRole('SUPER_ADMIN')) return true

  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const { data: member } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', familyId)
    .eq('user_id', user.id)
    .single()

  return member?.role === 'HEAD'
}

export async function canViewPicnic(picnicId: string): Promise<boolean> {
  const supabase = await getSupabase()

  // Check if picnic is active
  const { data: picnic } = await supabase
    .from('picnics')
    .select('is_active, created_by')
    .eq('id', picnicId)
    .single()

  if (!picnic) return false
  if (picnic.is_active) return true

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  // Creator can view
  if (picnic.created_by === user.id) return true

  // Admins can view
  if (await hasAnyRole(['SUPER_ADMIN', 'PICNIC_ADMIN'])) return true

  return false
}

export async function canManageGallery(picnicId: string): Promise<boolean> {
  if (await hasRole('SUPER_ADMIN')) return true
  if (!picnicId) return false

  // Check if user is picnic admin
  if (await hasRole('PICNIC_ADMIN')) return true

  // Check if user created the picnic
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const { data: picnic } = await supabase
    .from('picnics')
    .select('created_by')
    .eq('id', picnicId)
    .single()

  return picnic?.created_by === user.id
}

export async function getCurrentUser() {
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function getCurrentUserProfile() {
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  return profile
}

export async function getCurrentUserWithRoles() {
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return null

  const [profile, roles, familyMembers] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('user_roles').select('role').eq('user_id', user.id),
    supabase.from('family_members').select('*, families(*)').eq('user_id', user.id),
  ])

  return {
    user,
    profile: profile.data,
    roles: roles.data?.map(r => r.role) || [],
    families: familyMembers.data || [],
  }
}

// Permission checks for client-side (use with useAuth hook)
export const permissions = {
  superAdmin: ['SUPER_ADMIN'],
  picnicAdmin: ['SUPER_ADMIN', 'PICNIC_ADMIN'],
  member: ['SUPER_ADMIN', 'PICNIC_ADMIN', 'MEMBER'],
  familyHead: (familyId: string) => [`family_head_${familyId}`],
} as const

export function checkPermission(userRoles: UserRole[], requiredRoles: UserRole[]): boolean {
  return requiredRoles.some(r => userRoles.includes(r))
}

export function checkFamilyPermission(userFamilies: { family_id: string; role: string }[], familyId: string, requiredRole: string = 'HEAD'): boolean {
  const membership = userFamilies.find(f => f.family_id === familyId)
  return membership?.role === requiredRole
}