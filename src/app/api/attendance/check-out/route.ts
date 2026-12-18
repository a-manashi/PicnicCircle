import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'
import { checkOutSchema } from '@/modules/registrations/validations'
import { canManageAttendance } from '@/modules/registrations/permissions'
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
    const rateLimitResponse = await enforceRateLimit(request, 'attendance.check_out', userData.user.id)
    if (rateLimitResponse) return rateLimitResponse

    const body = await request.json()
    const validatedInput = checkOutSchema.parse(body)

    // Get registration to check permissions
    const { data: regData } = await supabase.rpc('get_family_registration', {
      p_registration_id: validatedInput.registration_id,
    })

    if (!regData || regData.length === 0) {
      return NextResponse.json({ error: 'Registration not found' }, { status: 404 })
    }

    const registration = regData[0]
    const permission = await canManageAttendance(userData.user.id, registration.family_id, registration.picnic_id)
    if (!permission.allowed) {
      return NextResponse.json({ error: permission.reason }, { status: 403 })
    }

    // Check out participant using database function
    const { data, error } = await supabase.rpc('check_out_participant', {
      p_registration_id: validatedInput.registration_id,
      p_participant_id: validatedInput.participant_id,
      p_checked_out_by: permission.memberId!,
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Audit logging
    await logAuditEvent({
      action: 'CHECK_OUT',
      resourceType: 'attendance_logs',
      resourceId: data?.id || 'unknown',
      newValues: {
        registration_id: validatedInput.registration_id,
        participant_id: validatedInput.participant_id,
        checked_out_by: permission.memberId,
      },
      metadata: { action_by: permission.memberId },
    })

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error('Error checking out participant:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}