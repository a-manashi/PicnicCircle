import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'
import { rsvpSchema } from '@/modules/picnics/validations'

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
    const validatedInput = rsvpSchema.parse({
      ...body,
      picnic_id: id,
    })

    // Verify member belongs to user
    const { data: member } = await supabase
      .from('family_members')
      .select('id, user_id')
      .eq('id', validatedInput.member_id)
      .single()

    if (!member || member.user_id !== userData.user?.id) {
      return NextResponse.json({ error: 'Invalid member' }, { status: 403 })
    }

    // Check if picnic exists and RSVP is open
    const { data: picnic } = await supabase
      .from('picnics')
      .select('id, status, requires_rsvp, rsvp_deadline, max_attendees')
      .eq('id', validatedInput.picnic_id)
      .single()

    if (!picnic) {
      return NextResponse.json({ error: 'Picnic not found' }, { status: 404 })
    }

    if (picnic.status !== 'PUBLISHED') {
      return NextResponse.json({ error: 'Cannot RSVP to unpublished picnic' }, { status: 400 })
    }

    if (picnic.rsvp_deadline && new Date(picnic.rsvp_deadline) < new Date()) {
      return NextResponse.json({ error: 'RSVP deadline has passed' }, { status: 400 })
    }

    // Check max attendees if going
    if (validatedInput.status === 'GOING' && picnic.max_attendees) {
      const { count } = await supabase
        .from('picnic_rsvps')
        .select('*', { count: 'exact', head: true })
        .eq('picnic_id', validatedInput.picnic_id)
        .eq('status', 'GOING')

      const totalAttendees = (count || 0) + validatedInput.adults_count + validatedInput.children_count
      if (totalAttendees > picnic.max_attendees) {
        return NextResponse.json({ error: 'Picnic has reached maximum attendees' }, { status: 400 })
      }
    }

    const { data, error } = await supabase
      .from('picnic_rsvps')
      .upsert({
        picnic_id: validatedInput.picnic_id,
        member_id: validatedInput.member_id,
        status: validatedInput.status,
        adults_count: validatedInput.adults_count || 1,
        children_count: validatedInput.children_count || 0,
        dietary_notes: validatedInput.dietary_notes,
      }, {
        onConflict: 'picnic_id,member_id',
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error('Error submitting RSVP:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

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

    const { data: memberships } = await supabase
      .from('family_members')
      .select('id')
      .eq('user_id', userData.user.id)
      .eq('status', 'ACTIVE')

    if (!memberships || memberships.length === 0) {
      return NextResponse.json({ rsvps: [] })
    }

    const memberIds = memberships.map((m) => m.id)

    const { data, error } = await supabase
      .from('picnic_rsvps')
      .select('*')
      .eq('picnic_id', id)
      .in('member_id', memberIds)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ rsvps: data || [] })
  } catch (error) {
    console.error('Error fetching RSVPs:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}