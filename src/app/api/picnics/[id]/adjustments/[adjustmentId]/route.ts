import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'
import { updateAdjustmentSchema } from '@/modules/picnics/validations'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; adjustmentId: string }> }
) {
  try {
    const { id, adjustmentId } = await params
    const supabase = await createClient()
    const userData = await getCurrentUser()

    if (!userData.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedInput = updateAdjustmentSchema.parse(body)

    const { data: adjustment } = await supabase
      .from('contribution_adjustments')
      .select(`
        id,
        contribution_id,
        adjusted_by,
        approved_by,
        contributions!inner(
          picnic_id,
          picnics!inner(family_id)
        )
      `)
      .eq('id', adjustmentId)
      .single()

    if (!adjustment) {
      return NextResponse.json({ error: 'Adjustment not found' }, { status: 404 })
    }

    const contributions = adjustment.contributions as { picnic_id: string; picnics: { family_id: string }[] }[]
    const contribution = contributions[0]
    const picnic = contribution.picnics[0]
    const familyId = picnic.family_id

    // Verify this adjustment belongs to the picnic
    if (contribution.picnic_id !== id) {
      return NextResponse.json({ error: 'Adjustment not found for this picnic' }, { status: 404 })
    }

    // Check if user is approver or has admin rights
    const isApprover = adjustment.approved_by === userData.user.id

    const { data: membership } = await supabase
      .from('family_members')
      .select('role')
      .eq('family_id', familyId)
      .eq('user_id', userData.user.id)
      .eq('status', 'ACTIVE')
      .single()

    const isFamilyHead = await supabase.rpc('is_family_head', {
      user_uuid: userData.user.id,
      family_uuid: familyId,
    })

    const { data: userRoles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id)

    const isAdmin = userRoles?.some(r => r.role === 'SUPER_ADMIN' || r.role === 'PICNIC_ADMIN') ?? false

    if (!isApprover && !(membership && ['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) && !isFamilyHead.data && !isAdmin) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { data, error } = await supabase
      .from('contribution_adjustments')
      .update(validatedInput)
      .eq('id', adjustmentId)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // If status changed to APPROVED, apply the adjustment to contribution
    if (validatedInput.status === 'APPROVED') {
      await supabase.rpc('apply_contribution_adjustment', { adjustment_id: adjustmentId })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error updating contribution adjustment:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid input', details: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}