import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUserWithRoles } from '@/lib/permissions'
import { addFamilyMemberSchema } from '@/modules/families/validations'
import { logAuditEvent } from '@/lib/audit'
import { createHashedInvitation } from '@/lib/security/invitations'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const userData = await getCurrentUserWithRoles()

  if (!userData?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = userData.user
  const roles = userData.roles

  const { id: familyId } = await params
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
      return NextResponse.json({ error: 'You do not have access to this family' }, { status: 403 })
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
    return NextResponse.json({ error: 'Failed to load family members' }, { status: 500 })
  }

  return NextResponse.json({ members })
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const userData = await getCurrentUserWithRoles()

  if (!userData?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = userData.user
  const roles = userData.roles

  const { id: familyId } = await params

  try {
    const body = await request.json()
    const validatedInput = addFamilyMemberSchema.parse(body)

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
      return NextResponse.json({ error: 'Only family head or super admin can add members' }, { status: 403 })
    }

    // Check if there's already a head (only one head allowed)
    if (validatedInput.role === 'head') {
      const { data: existingHead } = await supabase
        .from('family_members')
        .select('id')
        .eq('family_id', familyId)
        .eq('role', 'head')
        .single()

      if (existingHead) {
        return NextResponse.json({ error: 'Family already has a head. Only one head allowed.' }, { status: 400 })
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
    const { data: { users: existingUsers } } = await supabase.auth.admin.listUsers()
    const existingUser = existingUsers.find(u => u.email === validatedInput.email)

    const memberUserId = existingUser?.id

    // Create invitation if user doesn't exist
    if (!memberUserId) {
      const created = await createHashedInvitation({
        email: validatedInput.email,
        role: 'MEMBER',
        familyId,
        invitedBy: user.id,
      })

      if ('error' in created) {
        return NextResponse.json({ error: 'Failed to create invitation' }, { status: 500 })
      }

      return NextResponse.json({ invitation: created.invitation, requiresInvitation: true }, { status: 201 })
    }

    // Check if user is already a member of this family
    const { data: existingMember } = await supabase
      .from('family_members')
      .select('id')
      .eq('family_id', familyId)
      .eq('user_id', memberUserId)
      .single()

    if (existingMember) {
      return NextResponse.json({ error: 'This user is already a member of the family' }, { status: 400 })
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
      return NextResponse.json({ error: 'Failed to add family member' }, { status: 500 })
    }

    await logAuditEvent({
      action: 'CREATE',
      resourceType: 'family_member',
      resourceId: member.id,
      newValues: { family_id: familyId, role: member.role, full_name: member.full_name },
    })

    return NextResponse.json({ member }, { status: 201 })
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to add family member' }, { status: 500 })
  }
}