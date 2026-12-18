'use server'

import { createClient } from '@/lib/supabase/server'

export async function getCurrentUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return { user: null, profile: null, roles: [], families: [] }
  }

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  // Get user roles
  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  // Get user families
  const { data: familyMembers } = await supabase
    .from('family_members')
    .select('family_id, role')
    .eq('user_id', user.id)

  const families = familyMembers?.map(fm => fm.family_id) || []

  return {
    user,
    profile,
    roles: roles?.map(r => r.role) || [],
    families
  }
}

export async function getCurrentUserWithRoles() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return { user: null, profile: null, roles: [], familyMemberships: [] }
  }

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  // Get user roles
  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  // Get user family memberships with roles
  const { data: familyMemberships } = await supabase
    .from('family_members')
    .select('family_id, role')
    .eq('user_id', user.id)

  return {
    user,
    profile,
    roles: roles?.map(r => r.role) || [],
    familyMemberships: familyMemberships?.map(fm => ({ family_id: fm.family_id, role: fm.role })) || []
  }
}