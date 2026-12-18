import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'
import { createRegistrationSchema, registrationFiltersSchema } from '@/modules/registrations/validations'
import { canCreateRegistration } from '@/modules/registrations/permissions'
import { enforceRateLimit, checkSharedRateLimit } from '@/lib/security/rate-limit'
import { logAuditEvent } from '@/lib/audit'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const userData = await getCurrentUser()

    if (!userData.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Rate limiting
    const rateLimitResponse = await enforceRateLimit(request, 'registrations.list', userData.user.id)
    if (rateLimitResponse) return rateLimitResponse

    const { searchParams } = new URL(request.url)
    const filters = {
      family_id: searchParams.get('family_id') || undefined,
      picnic_id: searchParams.get('picnic_id') || undefined,
      status: searchParams.get('status') || undefined,
      page: parseInt(searchParams.get('page') || '1'),
      limit: parseInt(searchParams.get('limit') || '20'),
    }

    const validatedFilters = registrationFiltersSchema.parse(filters)
    const { family_id, picnic_id, status, page = 1, limit = 20 } = validatedFilters

    // Get user's family memberships
    const { data: memberships } = await supabase
      .from('family_members')
      .select('id, family_id, role')
      .eq('user_id', userData.user.id)
      .eq('status', 'ACTIVE')

    if (!memberships || memberships.length === 0) {
      return NextResponse.json({ registrations: [], total: 0, page, limit, totalPages: 0 })
    }

    const familyIds = memberships.map(m => m.family_id)
    const userRole = memberships[0]?.role || 'MEMBER'

    let query = supabase
      .from('picnic_registrations')
      .select(`
        *,
        family:families(id, name),
        registered_by_member:family_members!picnic_registrations_registered_by_fkey(id, user_id, display_name),
        participants:registration_participants(
          id,
          member_id,
          member:family_members!registration_participants_member_id_fkey(id, display_name, role, date_of_birth),
          attendance_status,
          checked_in_at,
          checked_out_at
        )
      `, { count: 'exact' })
      .order('created_at', { ascending: false })

    // If user is not admin, filter to their families
    if (!['SUPER_ADMIN', 'PICNIC_ADMIN'].includes(userRole)) {
      query = query.in('family_id', familyIds)
    }

    if (family_id) {
      // Verify user has access to this family
      if (!familyIds.includes(family_id) && !['SUPER_ADMIN', 'PICNIC_ADMIN'].includes(userRole)) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403 })
      }
      query = query.eq('family_id', family_id)
    }

    if (picnic_id) {
      query = query.eq('picnic_id', picnic_id)
    }

    if (status) {
      query = query.eq('status', status)
    }

    const from = (page - 1) * limit
    const to = from + limit - 1
    query = query.range(from, to)

    const { data, error, count } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Audit logging
    await logAuditEvent({
      action: 'READ',
      resourceType: 'picnic_registrations',
      resourceId: picnic_id || 'list',
      metadata: { filters: { family_id, picnic_id, status, page, limit }, count: count || 0 },
    })

    return NextResponse.json({
      registrations: data || [],
      total: count || 0,
      page,
      limit,
      totalPages: Math.ceil((count || 0) / limit),
    })
  } catch (error) {
    console.error('Error fetching registrations:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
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

    // Rate limiting
    const rateLimitResponse = await enforceRateLimit(request, 'registrations.create', userData.user.id)
    if (rateLimitResponse) return rateLimitResponse

    const body = await request.json()
    const validatedInput = createRegistrationSchema.parse(body)

    // Check permissions
    const permission = await canCreateRegistration(userData.user.id, validatedInput.family_id, validatedInput.picnic_id)
    if (!permission.allowed) {
      return NextResponse.json({ error: permission.reason }, { status: 403 })
    }

    // Call the database function to create registration
    const { data, error } = await supabase.rpc('create_family_registration', {
      p_family_id: validatedInput.family_id,
      p_picnic_id: validatedInput.picnic_id,
      p_registered_by: permission.memberId!,
      p_participants: validatedInput.participant_ids || [],
      p_dietary_notes: validatedInput.dietary_notes,
      p_transport_needed: validatedInput.transport_needed,
      p_special_requests: validatedInput.special_requests,
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Audit logging
    await logAuditEvent({
      action: 'CREATE',
      resourceType: 'picnic_registrations',
      resourceId: data?.id || 'unknown',
      newValues: {
        family_id: validatedInput.family_id,
        picnic_id: validatedInput.picnic_id,
        status: 'DRAFT',
        dietary_notes: validatedInput.dietary_notes,
        transport_needed: validatedInput.transport_needed,
        special_requests: validatedInput.special_requests,
      },
      metadata: { registered_by: permission.memberId },
    })

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error('Error creating registration:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}