import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUserWithRoles } from '@/lib/permissions'
import { updateProfileSchema } from '@/modules/members/validations'
import { logAuditEvent } from '@/lib/audit'

export async function GET() {
  const supabase = await createClient()
  const { user } = await getCurrentUserWithRoles()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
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
    return NextResponse.json({ error: 'Failed to load profile' }, { status: 500 })
  }

  return NextResponse.json({ profile })
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClient()
  const { user } = await getCurrentUserWithRoles()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json() as Record<string, unknown>

    // Ordinary profile updates must never accept role promotion fields.
    if ('role' in body || 'roles' in body || 'user_roles' in body) {
      return NextResponse.json(
        { error: 'Role changes are not allowed on this endpoint' },
        { status: 403 }
      )
    }

    const validatedInput = updateProfileSchema.parse(body)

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
      return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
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

    return NextResponse.json({ profile })
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
  }
}