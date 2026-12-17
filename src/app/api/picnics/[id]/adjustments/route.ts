import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'
import { createAdjustmentSchema } from '@/modules/picnics/validations'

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

    const isFamilyHead = await supabase.rpc('is_family_head', {
      user_uuid: userData.user.id,
      family_uuid: picnic.family_id,
    })

    const { data: userRoles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id)

    const isAdmin = userRoles?.some(r => r.role === 'SUPER_ADMIN' || r.role === 'PICNIC_ADMIN') ?? false

    if (!(membership && ['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) && !isFamilyHead.data && !isAdmin) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { data, error } = await supabase.rpc('get_picnic_contribution_adjustments', {
      picnic_uuid: id,
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ adjustments: data || [] })
  } catch (error) {
    console.error('Error fetching contribution adjustments:', error)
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
    const validatedInput = createAdjustmentSchema.parse(body)

    // Verify contribution exists and belongs to this picnic
    const { data: contribution } = await supabase
      .from('contributions')
      .select('id, picnic_id, user_id')
      .eq('id', validatedInput.contribution_id)
      .eq('picnic_id', id)
      .single()

    if (!contribution) {
      return NextResponse.json({ error: 'Contribution not found' }, { status: 404 })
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

    const isFamilyHead = await supabase.rpc('is_family_head', {
      user_uuid: userData.user.id,
      family_uuid: picnic.family_id,
    })

    const { data: userRoles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id)

    const isAdmin = userRoles?.some(r => r.role === 'SUPER_ADMIN' || r.role === 'PICNIC_ADMIN') ?? false

    if (!(membership && ['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) && !isFamilyHead.data && !isAdmin) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { data, error } = await supabase
      .from('contribution_adjustments')
      .insert({
        ...validatedInput,
        adjusted_by: userData.user.id,
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error('Error creating contribution adjustment:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}