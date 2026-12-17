import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const { id } = await params
  const body = await request.json()
  const { action } = body

  if (!['revoke', 'resend'].includes(action)) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  }

  // Get the invitation
  const { data: invitation, error: invError } = await supabase
    .from('invitations')
    .select('*')
    .eq('id', id)
    .single()

  if (invError || !invitation) {
    return NextResponse.json({ error: 'Invitation not found' }, { status: 404 })
  }

  // Check permissions
  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  const isAdmin = roles?.some(r => ['SUPER_ADMIN', 'PICNIC_ADMIN'].includes(r.role))
  const isInviter = invitation.invited_by === user.id

  if (!isAdmin && !isInviter) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
  }

  if (action === 'revoke') {
    const { error } = await supabase
      .from('invitations')
      .update({ status: 'REVOKED' })
      .eq('id', id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  }

  if (action === 'resend') {
    const { rotateInvitationToken } = await import('@/lib/security/invitations')
    const rotated = await rotateInvitationToken(id)

    if ('error' in rotated) {
      return NextResponse.json({ error: rotated.error }, { status: 400 })
    }

    // TODO: Resend invitation email with rotated.rawToken
    // await sendInvitationEmail(invitation.email, rotated.rawToken, invitation.role)

    return NextResponse.json({ success: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const { id } = await params

  // Get the invitation
  const { data: invitation, error: invError } = await supabase
    .from('invitations')
    .select('*')
    .eq('id', id)
    .single()

  if (invError || !invitation) {
    return NextResponse.json({ error: 'Invitation not found' }, { status: 404 })
  }

  // Check permissions - only super admin can delete
  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  const isSuperAdmin = roles?.some(r => r.role === 'SUPER_ADMIN')

  if (!isSuperAdmin) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
  }

  const { error } = await supabase
    .from('invitations')
    .delete()
    .eq('id', id)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }

  return NextResponse.json({ success: true })
}