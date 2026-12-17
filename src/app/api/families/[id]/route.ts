import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUserWithRoles } from '@/lib/permissions'
import { updateFamilySchema } from '@/modules/families/validations'
import { logAuditEvent } from '@/lib/audit'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id: familyId } = await params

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
    return NextResponse.json({ error: 'Family not found' }, { status: 404 })
  }

  // Check if user has access to this family
  const { data: membership } = await supabase
    .from('family_members')
    .select('id')
    .eq('family_id', familyId)
    .eq('user_id', user.id)
    .single()

  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  if (!membership && !isSuperAdmin) {
    return NextResponse.json({ error: 'You do not have access to this family' }, { status: 403 })
  }

  return NextResponse.json({ family })
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id: familyId } = await params

  try {
    const body = await request.json()
    const validatedInput = updateFamilySchema.parse(body)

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
      return NextResponse.json({ error: 'Only family head or super admin can update family' }, { status: 403 })
    }

    const { data: family, error } = await supabase
      .from('families')
      .update(validatedInput)
      .eq('id', familyId)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: 'Failed to update family' }, { status: 500 })
    }

    await logAuditEvent({
      action: 'UPDATE',
      resourceType: 'family',
      resourceId: familyId,
      newValues: validatedInput,
    })

    return NextResponse.json({ family })
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update family' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id: familyId } = await params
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
    return NextResponse.json({ error: 'Only family head or super admin can delete family' }, { status: 403 })
  }

  // Check if family has associated data
  const { data: picnics } = await supabase
    .from('picnics')
    .select('id')
    .eq('family_id', familyId)
    .limit(1)

  if (picnics && picnics.length > 0) {
    return NextResponse.json({ error: 'Cannot delete family with existing picnics. Archive picnics first.' }, { status: 400 })
  }

  const { error } = await supabase
    .from('families')
    .delete()
    .eq('id', familyId)

  if (error) {
    return NextResponse.json({ error: 'Failed to delete family' }, { status: 500 })
  }

  await logAuditEvent({
    action: 'DELETE',
    resourceType: 'family',
    resourceId: familyId,
  })

  return NextResponse.json({ success: true })
}