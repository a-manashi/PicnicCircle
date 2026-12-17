import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'
import { createMenuItemSchema } from '@/modules/picnics/validations'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createClient()
    const userData = await getCurrentUser()

    if (!userData.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data, error } = await supabase
      .from('menu_items')
      .select(`
        *,
        assigned_user:profiles!assigned_to(id, full_name, avatar_url)
      `)
      .eq('picnic_id', id)
      .order('category', { ascending: true })
      .order('name', { ascending: true })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ menu: data || [] })
  } catch (error) {
    console.error('Error fetching picnic menu:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createClient()
    const userData = await getCurrentUser()

    if (!userData.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedInput = createMenuItemSchema.parse({ ...body, picnic_id: id })

    // Check picnic permissions
    const { data: picnic } = await supabase
      .from('picnics')
      .select('family_id')
      .eq('id', id)
      .single()

    if (!picnic) {
      return NextResponse.json({ error: 'Picnic not found' }, { status: 404 })
    }

    const { data: membership } = await supabase
      .from('family_members')
      .select('role')
      .eq('family_id', picnic.family_id)
      .eq('user_id', userData.user.id)
      .eq('status', 'ACTIVE')
      .single()

    if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { data, error } = await supabase
      .from('menu_items')
      .insert(validatedInput)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error('Error creating menu item:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}