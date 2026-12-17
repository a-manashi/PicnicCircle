'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentUserWithRoles } from '@/lib/permissions'
import {
  updateProfileSchema,
  updateMemberRoleSchema,
  inviteMemberSchema,
  type UpdateProfileInput,
  type UpdateMemberRoleInput,
  type InviteMemberInput,
} from './validations'
import { revalidatePath } from 'next/cache'
import { logAuditEvent } from '@/lib/audit'
import { createInvitationInternal, resendInvitation } from '@/modules/auth/actions'
import type { FamilyMember, Invitation } from '@/lib/supabase/types'

type InvitationDelivery = Omit<Invitation, 'token_hash'> & { token?: string }

export async function getCurrentUserProfile() {
  const supabase = await createClient()
  const { user } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select(`
      *,
      family_members (
        id,
        family_id,
        role,
        full_name,
        families:family_id (
          id,
          name
        )
      ),
      user_roles (
        role
      )
    `)
    .eq('id', user.id)
    .single()

  if (error) {
    return { error: { form: ['Failed to load profile'] } }
  }

  return { profile }
}

export async function updateProfile(input: UpdateProfileInput) {
  const supabase = await createClient()
  const { user } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const validatedInput = updateProfileSchema.parse(input)

  const { data: profile, error } = await supabase
    .from('profiles')
    .update({
      full_name: validatedInput.fullName,
      phone: validatedInput.phone,
      date_of_birth: validatedInput.dateOfBirth,
      avatar_url: validatedInput.avatarUrl,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id)
    .select()
    .single()

  if (error) {
    return { error: { form: ['Failed to update profile'] } }
  }

  // If full name changed and user is a family head, update family_members
  if (validatedInput.fullName) {
    const { data: headMembership } = await supabase
      .from('family_members')
      .select('id, family_id')
      .eq('user_id', user.id)
      .eq('role', 'head')
      .single()

    if (headMembership) {
      await supabase
        .from('family_members')
        .update({ full_name: validatedInput.fullName })
        .eq('id', headMembership.id)
    }
  }

  await logAuditEvent({
    action: 'UPDATE',
    resourceType: 'profile',
    resourceId: user.id,
    newValues: validatedInput,
  })

  revalidatePath('/dashboard/profile')
  return { profile }
}

export async function getFamilyMembers(familyId: string) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  // Check access
  if (!isSuperAdmin) {
    const { data: membership } = await supabase
      .from('family_members')
      .select('id')
      .eq('family_id', familyId)
      .eq('user_id', user.id)
      .single()

    if (!membership) {
      return { error: { form: ['You do not have access to this family'] } }
    }
  }

  const { data: members, error } = await supabase
    .from('family_members')
    .select(`
      *,
      profiles:user_id (
        id,
        email,
        avatar_url,
        created_at
      )
    `)
    .eq('family_id', familyId)
    .order('display_order', { ascending: true })

  if (error) {
    return { error: { form: ['Failed to load family members'] } }
  }

  return { members }
}

export async function getMember(memberId: string) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const { data: member, error } = await supabase
    .from('family_members')
    .select(`
      *,
      profiles:user_id (
        id,
        email,
        avatar_url,
        created_at
      ),
      families:family_id (
        id,
        name
      )
    `)
    .eq('id', memberId)
    .single()

  if (error) {
    return { error: { form: ['Member not found'] } }
  }

  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  // Check access
  if (!isSuperAdmin) {
    const { data: membership } = await supabase
      .from('family_members')
      .select('id')
      .eq('family_id', member.family_id)
      .eq('user_id', user.id)
      .single()

    if (!membership) {
      return { error: { form: ['You do not have access to this member'] } }
    }
  }

  return { member }
}

export async function updateMemberRole(input: UpdateMemberRoleInput): Promise<{ member: FamilyMember } | { error: { form: string[] } }> {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const validatedInput = updateMemberRoleSchema.parse(input)

  // Get member to check family
  const { data: member } = await supabase
    .from('family_members')
    .select('family_id, role, user_id')
    .eq('id', validatedInput.memberId)
    .single()

  if (!member) {
    return { error: { form: ['Member not found'] } }
  }

  // Check if user is family head or super admin
  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', member.family_id)
    .eq('user_id', user.id)
    .single()

  const isFamilyHead = membership?.role === 'head'
  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  if (!isFamilyHead && !isSuperAdmin) {
    return { error: { form: ['Only family head or super admin can update member roles'] } }
  }

  // If changing to head, check no other head exists
  if (validatedInput.role === 'HEAD') {
    const { data: existingHead } = await supabase
      .from('family_members')
      .select('id')
      .eq('family_id', member.family_id)
      .eq('role', 'head')
      .neq('id', validatedInput.memberId)
      .single()

    if (existingHead) {
      return { error: { form: ['Family already has a head. Only one head allowed.'] } }
    }
  }

  const { data: updatedMember, error } = await supabase
    .from('family_members')
    .update({ role: validatedInput.role })
    .eq('id', validatedInput.memberId)
    .select()
    .single()

  if (error) {
    return { error: { form: ['Failed to update member role'] } }
  }

  await logAuditEvent({
    action: 'UPDATE',
    resourceType: 'family_member',
    resourceId: validatedInput.memberId,
    newValues: { role: validatedInput.role },
  })

  revalidatePath(`/dashboard/families/${member.family_id}`)
  return { member: updatedMember }
}

export async function inviteMember(input: InviteMemberInput): Promise<{ invitation: InvitationDelivery } | { error: { form: string[] } }> {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const validatedInput = inviteMemberSchema.parse(input)

  // Check permissions
  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  if (!isSuperAdmin) {
    // Check if user is family head or picnic admin
    const { data: familyMembership } = await supabase
      .from('family_members')
      .select('role')
      .eq('family_id', validatedInput.familyId)
      .eq('user_id', user.id)
      .single()

    const isFamilyHead = familyMembership?.role === 'head'

    let isPicnicAdmin = false
    if (validatedInput.picnicId) {
      const { data: picnicRole } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'PICNIC_ADMIN')
        .single()

      isPicnicAdmin = !!picnicRole
    }

    if (!isFamilyHead && !isPicnicAdmin) {
      return { error: { form: ['You do not have permission to invite members'] } }
    }
  }

  const result = await createInvitationInternal({
    email: validatedInput.email,
    role: validatedInput.role,
    familyId: validatedInput.familyId,
    picnicId: validatedInput.picnicId,
  })

  if (result.error) {
    return result
  }

  revalidatePath('/dashboard/families')
  revalidatePath('/dashboard/invitations')
  return { invitation: result.invitation }
}

export async function getAllUsers(search?: string, limit = 50, offset = 0) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  if (!isSuperAdmin) {
    return { error: { form: ['Only super admin can view all users'] } }
  }

  // Note: Supabase admin API doesn't support search directly in listUsers
  // We'll filter client-side or use a different approach
  const { data, error } = await supabase.auth.admin.listUsers({
    page: Math.floor(offset / limit) + 1,
    perPage: limit,
  })

  if (error) {
    return { error: { form: ['Failed to load users'] } }
  }

  // Filter by search term if provided
  let users = data.users
  if (search) {
    const searchLower = search.toLowerCase()
    users = users.filter(u =>
      u.email?.toLowerCase().includes(searchLower) ||
      u.user_metadata?.full_name?.toLowerCase().includes(searchLower)
    )
  }

  return { users, total: data.total }
}

export async function deleteUser(userId: string) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  if (!isSuperAdmin) {
    return { error: { form: ['Only super admin can delete users'] } }
  }

  // Prevent self-deletion
  if (userId === user.id) {
    return { error: { form: ['Cannot delete your own account'] } }
  }

  const { error } = await supabase.auth.admin.deleteUser(userId)

  if (error) {
    return { error: { form: ['Failed to delete user'] } }
  }

  await logAuditEvent({
    action: 'DELETE',
    resourceType: 'user',
    resourceId: userId,
  })

  revalidatePath('/dashboard/admin/users')
  return { success: true }
}

export async function updateUserRole(userId: string, role: 'SUPER_ADMIN' | 'PICNIC_ADMIN' | 'MEMBER') {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  if (!isSuperAdmin) {
    return { error: { form: ['Only super admin can update user roles'] } }
  }

  // Prevent self-demotion from super admin
  if (userId === user.id && roles.includes('SUPER_ADMIN') && role !== 'SUPER_ADMIN') {
    return { error: { form: ['Cannot remove your own super admin role'] } }
  }

  // Check current roles
  const { data: currentRoles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)

  const hasRole = currentRoles?.some(r => r.role === role)

  if (hasRole) {
    return { error: { form: ['User already has this role'] } }
  }

  // If adding super admin, ensure only one super admin exists
  if (role === 'SUPER_ADMIN') {
    const { data: existingSuperAdmins } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'SUPER_ADMIN')

    if (existingSuperAdmins && existingSuperAdmins.length > 0 && !existingSuperAdmins.some(u => u.user_id === userId)) {
      return { error: { form: ['Only one super admin allowed'] } }
    }
  }

  // Add new role
  const { error } = await supabase
    .from('user_roles')
    .insert({ user_id: userId, role })

  if (error) {
    return { error: { form: ['Failed to update user role'] } }
  }

  await logAuditEvent({
    action: 'UPDATE',
    resourceType: 'user_role',
    resourceId: userId,
    newValues: { role },
  })

  revalidatePath('/dashboard/admin/users')
  return { success: true }
}

export async function removeUserRole(userId: string, role: 'SUPER_ADMIN' | 'PICNIC_ADMIN' | 'MEMBER') {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  if (!isSuperAdmin) {
    return { error: { form: ['Only super admin can remove user roles'] } }
  }

  // Prevent self-demotion from super admin
  if (userId === user.id && role === 'SUPER_ADMIN') {
    return { error: { form: ['Cannot remove your own super admin role'] } }
  }

  const { error } = await supabase
    .from('user_roles')
    .delete()
    .eq('user_id', userId)
    .eq('role', role)

  if (error) {
    return { error: { form: ['Failed to remove user role'] } }
  }

  await logAuditEvent({
    action: 'DELETE',
    resourceType: 'user_role',
    resourceId: userId,
    oldValues: { role },
  })

  revalidatePath('/dashboard/admin/users')
  return { success: true }
}

export async function removeFamilyMember(memberId: string): Promise<{ success: true } | { error: { form: string[] } }> {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  // Get member to check family
  const { data: member } = await supabase
    .from('family_members')
    .select('family_id, role, user_id')
    .eq('id', memberId)
    .single()

  if (!member) {
    return { error: { form: ['Member not found'] } }
  }

  // Check if user is family head or super admin
  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', member.family_id)
    .eq('user_id', user.id)
    .single()

  const isFamilyHead = membership?.role === 'head'

  if (!isFamilyHead && !isSuperAdmin) {
    return { error: { form: ['Only family head or super admin can remove members'] } }
  }

  // Prevent removing the family head
  if (member.role === 'head') {
    return { error: { form: ['Cannot remove the family head'] } }
  }

  const { error } = await supabase
    .from('family_members')
    .delete()
    .eq('id', memberId)

  if (error) {
    return { error: { form: ['Failed to remove family member'] } }
  }

  await logAuditEvent({
    action: 'DELETE',
    resourceType: 'family_member',
    resourceId: memberId,
  })

  revalidatePath(`/dashboard/families/${member.family_id}`)
  return { success: true }
}

// Alias exports for backward compatibility
export const inviteMemberAction = inviteMember
export const updateMemberRoleAction = updateMemberRole
export const removeMemberAction = removeFamilyMember
export const resendInvitationAction = resendInvitation