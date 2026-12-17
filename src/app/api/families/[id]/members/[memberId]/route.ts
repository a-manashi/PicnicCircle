import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUserWithRoles } from '@/lib/permissions'
import { updateFamilyMemberSchema, removeFamilyMemberSchema } from '@/modules/families/validations'
import { logAuditEvent } from '@/lib/audit'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id: familyId, memberId } = await params

  try {
    const body = await request.json()
    const validatedInput = updateFamilyMemberSchema.parse(body)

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
      return NextResponse.json({ error: 'Only family head or super admin can update members' }, { status: 403 })
    }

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
        return NextResponse.json({ error: 'Family already has a head. Only one head allowed.' }, { status: 400 })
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
      return NextResponse.json({ error: 'Failed to update family member' }, { status: 500 })
    }

    await logAuditEvent({
      action: 'UPDATE',
      resourceType: 'family_member',
      resourceId: memberId,
      newValues: validatedInput,
    })

    return NextResponse.json({ member })
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update family member' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id: familyId, memberId } = await params

  try {
    removeFamilyMemberSchema.parse({ memberId })

    // Get member details to check family
    const { data: member } = await supabase
      .from('family_members')
      .select('family_id, role, user_id')
      .eq('id', memberId)
      .single()

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    if (member.family_id !== familyId) {
      return NextResponse.json({ error: 'Member not found in this family' }, { status: 404 })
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
      return NextResponse.json(
        { error: 'You can only remove yourself, or family head/super admin can remove others' },
        { status: 403 }
      )
    }

    // Prevent removing the only head
    if (member.role === 'head') {
      const { data: otherMembers } = await supabase
        .from('family_members')
        .select('id')
        .eq('family_id', member.family_id)
        .neq('id', memberId)

      if (otherMembers && otherMembers.length > 0) {
        return NextResponse.json(
          { error: 'Cannot remove family head while other members exist. Transfer head role first.' },
          { status: 400 }
        )
      }
    }

    const { error } = await supabase
      .from('family_members')
      .delete()
      .eq('id', memberId)

    if (error) {
      return NextResponse.json({ error: 'Failed to remove family member' }, { status: 500 })
    }

    await logAuditEvent({
      action: 'DELETE',
      resourceType: 'family_member',
      resourceId: memberId,
      oldValues: { family_id: member.family_id, role: member.role },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to remove family member' }, { status: 500 })
  }
}