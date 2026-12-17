import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'
import { createPicnicSchema, picnicFiltersSchema } from '@/modules/picnics/validations'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const userData = await getCurrentUser()

    if (!userData.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const filters = {
      family_id: searchParams.get('family_id') || undefined,
      status: searchParams.get('status') || undefined,
      upcoming: searchParams.get('upcoming') === 'true' ? true : undefined,
      page: parseInt(searchParams.get('page') || '1'),
      limit: parseInt(searchParams.get('limit') || '20'),
    }

    const validatedFilters = picnicFiltersSchema.parse(filters)
    const { family_id, status, upcoming, page = 1, limit = 20 } = validatedFilters

    let query = supabase
      .from('picnics')
      .select(`
        *,
        family:families(id, name),
        rsvps:picnic_rsvps(count)
      `, { count: 'exact' })
      .order('start_date', { ascending: true })

    if (family_id) {
      query = query.eq('family_id', family_id)
    }

    if (status) {
      query = query.eq('status', status)
    }

    if (upcoming) {
      const now = new Date().toISOString()
      query = query.gte('start_date', now).in('status', ['DRAFT', 'PUBLISHED'])
    }

    const from = (page - 1) * limit
    const to = from + limit - 1
    query = query.range(from, to)

    const { data, error, count } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      picnics: data || [],
      total: count || 0,
      page,
      limit,
      totalPages: Math.ceil((count || 0) / limit),
    })
  } catch (error) {
    console.error('Error fetching picnics:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const userData = await getCurrentUser()

    if (!userData.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedInput = createPicnicSchema.parse(body)

    // Check if user is a member of the family with appropriate role
    const { data: membership } = await supabase
      .from('family_members')
      .select('role')
      .eq('family_id', validatedInput.family_id)
      .eq('user_id', userData.user.id)
      .eq('status', 'ACTIVE')
      .single()

    if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
      return NextResponse.json({ error: 'Insufficient permissions to create picnics' }, { status: 403 })
    }

    const { data, error } = await supabase
      .from('picnics')
      .insert({
        ...validatedInput,
        created_by: userData.user.id,
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error('Error creating picnic:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}