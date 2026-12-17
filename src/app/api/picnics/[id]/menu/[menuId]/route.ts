import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'
import { updateMenuItemSchema } from '@/modules/picnics/validations'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; menuId: string }> }
) {
  try {
    const { id, menuId } = await params
    const supabase = await createClient()
    const userData = await getCurrentUser()

    if (!userData.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedInput = updateMenuItemSchema.parse(body)

    const { data: item } = await supabase
      .from('menu_items')
      .select('picnic_id, assigned_to')
      .eq('id', menuId)
      .single()

    if (!item) {
      return NextResponse.json({ error: 'Menu item not found' }, { status: 404 })
    }

    const { data: picnic } = await supabase
      .from('picnics')
      .select('family_id')
      .eq('id', item.picnic_id)
      .single()

    if (!picnic) {
      return NextResponse.json({ error: 'Picnic not found' }, { status: 404 })
    }

    // Allow update if user is admin OR assigned to the item
    const { data: membership } = await supabase
      .from('family_members')
      .select('role')
      .eq('family_id', picnic.family_id)
      .eq('user_id', userData.user.id)
      .eq('status', 'ACTIVE')
      .single()

    const isAdmin = membership && ['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)
    const isAssigned = item.assigned_to === userData.user.id

    if (!isAdmin && !isAssigned) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { data, error } = await supabase
      .from('menu_items')
      .update(validatedInput)
      .eq('id', menuId)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error updating menu item:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; menuId: string }> }
) {
  try {
    const { id, menuId } = await params
    const supabase = await createClient()
    const userData = await getCurrentUser()

    if (!userData.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: item } = await supabase
      .from('menu_items')
      .select('picnic_id')
      .eq('id', menuId)
      .single()

    if (!item) {
      return NextResponse.json({ error: 'Menu item not found' }, { status: 404 })
    }

    const { data: picnic } = await supabase
      .from('picnics')
      .select('family_id')
      .eq('id', item.picnic_id)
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

    const { error } = await supabase
      .from('menu_items')
      .delete()
      .eq('id', menuId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting menu item:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}