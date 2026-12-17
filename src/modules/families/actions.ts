'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentUserWithRoles } from '@/lib/permissions'
import {
  createFamilySchema,
  updateFamilySchema,
  addFamilyMemberSchema,
  updateFamilyMemberSchema,
  type CreateFamilyInput,
  type UpdateFamilyInput,
  type AddFamilyMemberInput,
  type UpdateFamilyMemberInput,
  type RemoveFamilyMemberInput,
} from './validations'
import { revalidatePath } from 'next/cache'
import { logAuditEvent } from '@/lib/audit'

export async function createFamily(input: CreateFamilyInput) {
  const supabase = await createClient()
  const { user } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in to create a family'] } }
  }

  // Check if user already has a family
  const { data: existingFamily } = await supabase
    .from('families')
    .select('id')
    .eq('created_by', user.id)
    .single()

  if (existingFamily) {
    return { error: { form: ['You already have a family. You can only create one family.'] } }
  }

  const validatedInput = createFamilySchema.parse(input)

  const { data: family, error } = await supabase
    .from('families')
    .insert({
      name: validatedInput.name,
      description: validatedInput.description,
      created_by: user.id,
    })
    .select()
    .single()

  if (error) {
    return { error: { form: ['Failed to create family. Please try again.'] } }
  }

  // Add creator as family head
  const { error: memberError } = await supabase
    .from('family_members')
    .insert({
      family_id: family.id,
      user_id: user.id,
      role: 'head',
      full_name: user.user_metadata?.full_name || 'Family Head',
      display_order: 0,
    })

  if (memberError) {
    // Cleanup family if member creation fails
    await supabase.from('families').delete().eq('id', family.id)
    return { error: { form: ['Failed to add you as family head. Please try again.'] } }
  }

  await logAuditEvent({
    action: 'CREATE',
    resourceType: 'family',
    resourceId: family.id,
    newValues: { name: family.name },
  })

  revalidatePath('/dashboard/families')
  return { family }
}

export async function updateFamily(familyId: string, input: UpdateFamilyInput) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  // Check if user is family head or super admin
  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', familyId)
    .eq('user_id', user.id)
    .single()

  const isFamilyHead = membership?.role === 'head'
  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  if (!isFamilyHead && !isSuperAdmin) {
    return { error: { form: ['Only family head or super admin can update family'] } }
  }

  const validatedInput = updateFamilySchema.parse(input)

  const { data: family, error } = await supabase
    .from('families')
    .update(validatedInput)
    .eq('id', familyId)
    .select()
    .single()

  if (error) {
    return { error: { form: ['Failed to update family. Please try again.'] } }
  }

  await logAuditEvent({
    action: 'UPDATE',
    resourceType: 'family',
    resourceId: familyId,
    newValues: validatedInput,
  })

  revalidatePath('/dashboard/families')
  revalidatePath(`/dashboard/families/${familyId}`)
  return { family }
}

export async function getFamilyById(familyId: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const { data: family, error } = await supabase
    .from('families')
    .select(`
      *,
      family_members (
        id,
        user_id,
        role,
        full_name,
        phone,
        date_of_birth,
        display_order,
        created_at,
        profiles:user_id (
          id,
          email,
          avatar_url
        )
      )
    `)
    .eq('id', familyId)
    .single()

  if (error) {
    return { error: { form: ['Family not found'] } }
  }

  // Check if user has access to this family
  const { data: membership } = await supabase
    .from('family_members')
    .select('id')
    .eq('family_id', familyId)
    .eq('user_id', user.id)
    .single()

  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  const isSuperAdmin = roles?.some(r => r.role === 'SUPER_ADMIN')

  if (!membership && !isSuperAdmin) {
    return { error: { form: ['You do not have access to this family'] } }
  }

  return { family }
}

export async function getUserFamilies() {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  let query = supabase
    .from('families')
    .select(`
      *,
      family_members (
        id,
        user_id,
        role,
        full_name,
        display_order
      )
    `)

  if (!isSuperAdmin) {
    query = query.eq('family_members.user_id', user.id)
  }

  const { data: families, error } = await query.order('created_at', { ascending: false })

  if (error) {
    return { error: { form: ['Failed to load families'] } }
  }

  return { families }
}

export async function addFamilyMember(familyId: string, input: AddFamilyMemberInput) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  // Check if user is family head or super admin
  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', familyId)
    .eq('user_id', user.id)
    .single()

  const isFamilyHead = membership?.role === 'head'
  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  if (!isFamilyHead && !isSuperAdmin) {
    return { error: { form: ['Only family head or super admin can add members'] } }
  }

  const validatedInput = addFamilyMemberSchema.parse(input)

  // Check if there's already a head (only one head allowed)
  if (validatedInput.role === 'head') {
    const { data: existingHead } = await supabase
      .from('family_members')
      .select('id')
      .eq('family_id', familyId)
      .eq('role', 'head')
      .single()

    if (existingHead) {
      return { error: { form: ['Family already has a head. Only one head allowed.'] } }
    }
  }

  // Get the next display order
  const { data: maxOrder } = await supabase
    .from('family_members')
    .select('display_order')
    .eq('family_id', familyId)
    .order('display_order', { ascending: false })
    .limit(1)
    .single()

  const nextOrder = (maxOrder?.display_order ?? -1) + 1

  // Check if user already exists
  const { data: { users } } = await supabase.auth.admin.listUsers()
  const existingUser = users?.find(u => u.email === validatedInput.email)

  const memberUserId = existingUser?.id

  // Create invitation if user doesn't exist
  if (!memberUserId) {
    const { createHashedInvitation } = await import('@/lib/security/invitations')
    const created = await createHashedInvitation({
      email: validatedInput.email,
      role: 'MEMBER',
      familyId,
      invitedBy: user.id,
    })

    if ('error' in created) {
      return { error: { form: ['Failed to create invitation'] } }
    }

    return { invitation: created.invitation, requiresInvitation: true }
  }

  // Check if user is already a member of this family
  const { data: existingMember } = await supabase
    .from('family_members')
    .select('id')
    .eq('family_id', familyId)
    .eq('user_id', memberUserId)
    .single()

  if (existingMember) {
    return { error: { form: ['This user is already a member of the family'] } }
  }

  const { data: member, error } = await supabase
    .from('family_members')
    .insert({
      family_id: familyId,
      user_id: memberUserId,
      role: validatedInput.role,
      full_name: validatedInput.fullName,
      phone: validatedInput.phone,
      date_of_birth: validatedInput.dateOfBirth,
      display_order: nextOrder,
    })
    .select()
    .single()

  if (error) {
    return { error: { form: ['Failed to add family member'] } }
  }

  await logAuditEvent({
    action: 'CREATE',
    resourceType: 'family_member',
    resourceId: member.id,
    newValues: { family_id: familyId, role: member.role, full_name: member.full_name },
  })

  revalidatePath('/dashboard/families')
  revalidatePath(`/dashboard/families/${familyId}`)
  return { member }
}

export async function updateFamilyMember(familyId: string, memberId: string, input: UpdateFamilyMemberInput) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  // Check if user is family head or super admin
  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', familyId)
    .eq('user_id', user.id)
    .single()

  const isFamilyHead = membership?.role === 'head'
  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  if (!isFamilyHead && !isSuperAdmin) {
    return { error: { form: ['Only family head or super admin can update members'] } }
  }

  const validatedInput = updateFamilyMemberSchema.parse(input)

  // If changing role to head, check no other head exists
  if (validatedInput.role === 'head') {
    const { data: existingHead } = await supabase
      .from('family_members')
      .select('id')
      .eq('family_id', familyId)
      .eq('role', 'head')
      .neq('id', memberId)
      .single()

    if (existingHead) {
      return { error: { form: ['Family already has a head. Only one head allowed.'] } }
    }
  }

  const { data: member, error } = await supabase
    .from('family_members')
    .update(validatedInput)
    .eq('id', memberId)
    .eq('family_id', familyId)
    .select()
    .single()

  if (error) {
    return { error: { form: ['Failed to update family member'] } }
  }

  await logAuditEvent({
    action: 'UPDATE',
    resourceType: 'family_member',
    resourceId: memberId,
    newValues: validatedInput,
  })

  revalidatePath('/dashboard/families')
  revalidatePath(`/dashboard/families/${familyId}`)
  return { member }
}

export async function removeFamilyMember(input: RemoveFamilyMemberInput) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const { memberId } = input

  // Get member details to check family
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
  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  // Users can remove themselves (but not if they're the only head)
  const isSelf = member.user_id === user.id

  if (!isFamilyHead && !isSuperAdmin && !isSelf) {
    return { error: { form: ['You can only remove yourself, or family head/super admin can remove others'] } }
  }

  // Prevent removing the only head
  if (member.role === 'head') {
    const { data: otherMembers } = await supabase
      .from('family_members')
      .select('id')
      .eq('family_id', member.family_id)
      .neq('id', memberId)

    if (otherMembers && otherMembers.length > 0) {
      return { error: { form: ['Cannot remove family head while other members exist. Transfer head role first.'] } }
    }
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
    oldValues: { family_id: member.family_id, role: member.role },
  })

  revalidatePath('/dashboard/families')
  revalidatePath(`/dashboard/families/${member.family_id}`)
  return { success: true }
}

export async function reorderFamilyMembers(familyId: string, memberOrders: { id: string; display_order: number }[]) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  // Check if user is family head or super admin
  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', familyId)
    .eq('user_id', user.id)
    .single()

  const isFamilyHead = membership?.role === 'head'
  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  if (!isFamilyHead && !isSuperAdmin) {
    return { error: { form: ['Only family head or super admin can reorder members'] } }
  }

  // Update display_order for each member
  for (const { id, display_order } of memberOrders) {
    const { error } = await supabase
      .from('family_members')
      .update({ display_order })
      .eq('id', id)
      .eq('family_id', familyId)

    if (error) {
      return { error: { form: ['Failed to reorder members'] } }
    }
  }

  revalidatePath(`/dashboard/families/${familyId}`)
  return { success: true }
}

// Alias exports for backward compatibility
export const createFamilyAction = createFamily
export const updateFamilyAction = updateFamily
export const deleteFamilyAction = deleteFamily
export const getFamiliesForUser = getUserFamilies

export async function deleteFamily(familyId: string) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return { error: { form: ['You must be signed in'] } }
  }

  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  // Check if user is family head
  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', familyId)
    .eq('user_id', user.id)
    .single()

  const isFamilyHead = membership?.role === 'head'

  if (!isFamilyHead && !isSuperAdmin) {
    return { error: { form: ['Only family head or super admin can delete family'] } }
  }

  // Check if family has associated data
  const { data: picnics } = await supabase
    .from('picnics')
    .select('id')
    .eq('family_id', familyId)
    .limit(1)

  if (picnics && picnics.length > 0) {
    return { error: { form: ['Cannot delete family with existing picnics. Archive picnics first.'] } }
  }

  const { error } = await supabase
    .from('families')
    .delete()
    .eq('id', familyId)

  if (error) {
    return { error: { form: ['Failed to delete family'] } }
  }

  await logAuditEvent({
    action: 'DELETE',
    resourceType: 'family',
    resourceId: familyId,
    newValues: {},
  })

  revalidatePath('/dashboard/families')
  return { success: true }
}