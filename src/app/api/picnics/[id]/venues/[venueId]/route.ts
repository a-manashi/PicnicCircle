import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; venueId: string }> }
) {
  try {
    const { id, venueId } = await params
    const supabase = await createClient()
    const userData = await getCurrentUser()

    if (!userData.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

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

    const { error } = await supabase
      .from('picnic_venues')
      .delete()
      .eq('picnic_id', id)
      .eq('venue_id', venueId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error removing venue from picnic:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}