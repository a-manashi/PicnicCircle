import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'
import { addParticipantSchema, removeParticipantSchema } from '@/modules/registrations/validations'
import { canManageRegistration } from '@/modules/registrations/permissions'
import { enforceRateLimit } from '@/lib/security/rate-limit'
import { logAuditEvent } from '@/lib/audit'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const userData = await getCurrentUser()

    if (!userData.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Rate limiting
    const rateLimitResponse = await enforceRateLimit(request, 'registrations.add_participant', userData.user.id)
    if (rateLimitResponse) return rateLimitResponse

    const body = await request.json()
    const validatedInput = addParticipantSchema.parse(body)

    // Get registration to check permissions
    const { data: regData } = await supabase.rpc('get_family_registration', {
      p_registration_id: validatedInput.registration_id,
    })

    if (!regData || regData.length === 0) {
      return NextResponse.json({ error: 'Registration not found' }, { status: 404 })
    }

    const registration = regData[0]
    const permission = await canManageRegistration(userData.user.id, registration.family_id, registration.picnic_id)
    if (!permission.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Add participant using database function
    const { data, error } = await supabase.rpc('add_registration_participant', {
      p_registration_id: validatedInput.registration_id,
      p_member_id: validatedInput.family_member_id,
      p_participant_role: validatedInput.participant_role || 'ADULT',
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Audit logging
    await logAuditEvent({
      action: 'CREATE',
      resourceType: 'registration_participants',
      resourceId: data?.id || 'unknown',
      newValues: {
        registration_id: validatedInput.registration_id,
        member_id: validatedInput.family_member_id,
        participant_role: validatedInput.participant_role || 'ADULT',
      },
      metadata: { added_by: permission.memberId },
    })

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error('Error adding participant:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient()
    const userData = await getCurrentUser()

    if (!userData.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Rate limiting
    const rateLimitResponse = await enforceRateLimit(request, 'registrations.remove_participant', userData.user.id)
    if (rateLimitResponse) return rateLimitResponse

    const { searchParams } = new URL(request.url)
    const registrationId = searchParams.get('registration_id')
    const participantId = searchParams.get('participant_id')

    if (!registrationId || !participantId) {
      return NextResponse.json({ error: 'Missing registration_id or participant_id' }, { status: 400 })
    }

    const validatedInput = removeParticipantSchema.parse({
      registration_id: registrationId,
      participant_id: participantId,
    })

    // Get registration to check permissions
    const { data: regData } = await supabase.rpc('get_family_registration', {
      p_registration_id: validatedInput.registration_id,
    })

    if (!regData || regData.length === 0) {
      return NextResponse.json({ error: 'Registration not found' }, { status: 404 })
    }

    const registration = regData[0]
    const permission = await canManageRegistration(userData.user.id, registration.family_id, registration.picnic_id)
    if (!permission.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get participant details for audit logging before removal
    const { data: participantData } = await supabase
      .from('registration_participants')
      .select('id, registration_id, family_member_id, participant_role')
      .eq('id', validatedInput.participant_id)
      .single()

    // Remove participant using database function
    const { data, error } = await supabase.rpc('remove_registration_participant', {
      p_registration_id: validatedInput.registration_id,
      p_participant_id: validatedInput.participant_id,
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Audit logging
    if (participantData) {
      await logAuditEvent({
        action: 'DELETE',
        resourceType: 'registration_participants',
        resourceId: validatedInput.participant_id,
        oldValues: {
          registration_id: participantData.registration_id,
          member_id: participantData.family_member_id,
          participant_role: participantData.participant_role,
        },
        metadata: { removed_by: permission.memberId },
      })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error removing participant:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}