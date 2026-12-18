import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'
import { updateRegistrationSchema } from '@/modules/registrations/validations'
import { canManageRegistration } from '@/modules/registrations/permissions'
import { enforceRateLimit } from '@/lib/security/rate-limit'
import { logAuditEvent } from '@/lib/audit'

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

    // Rate limiting
    const rateLimitResponse = await enforceRateLimit(request, 'registrations.list', userData.user.id)
    if (rateLimitResponse) return rateLimitResponse

    // Call database function to get registration with participants
    const { data, error } = await supabase.rpc('get_family_registration', {
      p_registration_id: id,
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    if (!data || data.length === 0) {
      return NextResponse.json({ error: 'Registration not found' }, { status: 404 })
    }

    const registration = data[0]

    // Check if user has permission to view this registration
    const permission = await canManageRegistration(userData.user.id, registration.family_id, registration.picnic_id)
    if (!permission.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Audit logging
    await logAuditEvent({
      action: 'READ',
      resourceType: 'picnic_registrations',
      resourceId: id,
    })

    return NextResponse.json(registration)
  } catch (error) {
    console.error('Error fetching registration:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(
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

    // Rate limiting
    const rateLimitResponse = await enforceRateLimit(request, 'registrations.update', userData.user.id)
    if (rateLimitResponse) return rateLimitResponse

    const body = await request.json()
    const validatedInput = updateRegistrationSchema.parse(body)

    // First get the registration to check permissions
    const { data: regData } = await supabase.rpc('get_family_registration', {
      p_registration_id: id,
    })

    if (!regData || regData.length === 0) {
      return NextResponse.json({ error: 'Registration not found' }, { status: 404 })
    }

    const registration = regData[0]
    const permission = await canManageRegistration(userData.user.id, registration.family_id, registration.picnic_id)
    if (!permission.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get old values for audit logging
    const oldValues = {
      dietary_notes: registration.dietary_notes,
      transport_needed: registration.transport_needed,
      special_requests: registration.special_requests,
    }

    // Update the registration
    const { data, error } = await supabase
      .from('picnic_registrations')
      .update({
        dietary_notes: validatedInput.dietary_notes,
        transport_needed: validatedInput.transport_needed,
        special_requests: validatedInput.special_requests,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Audit logging
    await logAuditEvent({
      action: 'UPDATE',
      resourceType: 'picnic_registrations',
      resourceId: id,
      oldValues,
      newValues: {
        dietary_notes: validatedInput.dietary_notes,
        transport_needed: validatedInput.transport_needed,
        special_requests: validatedInput.special_requests,
      },
      metadata: { updated_by: permission.memberId },
    })

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error updating registration:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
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

    // Rate limiting
    const rateLimitResponse = await enforceRateLimit(request, 'registrations.cancel', userData.user.id)
    if (rateLimitResponse) return rateLimitResponse

    // First get the registration to check permissions
    const { data: regData } = await supabase.rpc('get_family_registration', {
      p_registration_id: id,
    })

    if (!regData || regData.length === 0) {
      return NextResponse.json({ error: 'Registration not found' }, { status: 404 })
    }

    const registration = regData[0]
    const permission = await canManageRegistration(userData.user.id, registration.family_id, registration.picnic_id)
    if (!permission.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get old values for audit logging
    const oldValues = {
      status: registration.status,
      dietary_notes: registration.dietary_notes,
      transport_needed: registration.transport_needed,
      special_requests: registration.special_requests,
    }

    // Cancel the registration using the database function
    const { data, error } = await supabase.rpc('cancel_registration', {
      p_registration_id: id,
      p_cancelled_by: permission.memberId!,
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Audit logging
    await logAuditEvent({
      action: 'DELETE',
      resourceType: 'picnic_registrations',
      resourceId: id,
      oldValues,
      newValues: { status: 'CANCELLED' },
      metadata: { cancelled_by: permission.memberId },
    })

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error cancelling registration:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}