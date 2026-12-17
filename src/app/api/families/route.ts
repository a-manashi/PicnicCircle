import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUserWithRoles } from '@/lib/permissions'
import { createFamilySchema } from '@/modules/families/validations'
import { logAuditEvent } from '@/lib/audit'

export async function GET() {
  const supabase = await createClient()
  const { user, roles } = await getCurrentUserWithRoles()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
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
    return NextResponse.json({ error: 'Failed to load families' }, { status: 500 })
  }

  return NextResponse.json({ families })
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { user } = await getCurrentUserWithRoles()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const validatedInput = createFamilySchema.parse(body)

    // Check if user already has a family
    const { data: existingFamily } = await supabase
      .from('families')
      .select('id')
      .eq('created_by', user.id)
      .single()

    if (existingFamily) {
      return NextResponse.json(
        { error: 'You already have a family. You can only create one family.' },
        { status: 400 }
      )
    }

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
      return NextResponse.json({ error: 'Failed to create family' }, { status: 500 })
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
      return NextResponse.json({ error: 'Failed to add you as family head' }, { status: 500 })
    }

    await logAuditEvent({
      action: 'CREATE',
      resourceType: 'family',
      resourceId: family.id,
      newValues: { name: family.name },
    })

    return NextResponse.json({ family }, { status: 201 })
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to create family' }, { status: 500 })
  }
}