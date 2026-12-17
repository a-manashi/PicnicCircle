import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { createInvitationSchema } from '@/modules/auth/validations'
import { createHashedInvitation } from '@/lib/security/invitations'
import { enforceRateLimit } from '@/lib/security/rate-limit'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  // Get user's roles
  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  const isAdmin = roles?.some(r => ['SUPER_ADMIN', 'PICNIC_ADMIN'].includes(r.role))

  let query = supabase
    .from('invitations')
    .select(`
      id, email, family_id, invited_by, role, expires_at, status, accepted_at, created_at,
      invited_by_profile:profiles!invitations_invited_by_fkey(full_name, email),
      family:families(name)
    `)
    .order('created_at', { ascending: false })

  // If not admin, only show invitations sent by user
  if (!isAdmin) {
    query = query.eq('invited_by', user.id)
  }

  const { data, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }

  return NextResponse.json({ invitations: data })
}

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'invitations.create')
  if (limited) return limited

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  // Check if user can create invitations
  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  const canInvite = roles?.some(r => ['SUPER_ADMIN', 'PICNIC_ADMIN'].includes(r.role))

  let familyId: string | null = null

  if (!canInvite) {
    // Check if family head
    const { data: familyHead } = await supabase
      .from('family_members')
      .select('family_id')
      .eq('user_id', user.id)
      .eq('role', 'HEAD')
      .single()

    if (!familyHead) {
      return NextResponse.json({ error: 'Not authorized to send invitations' }, { status: 403 })
    }
    familyId = familyHead.family_id
  }

  const formData = await request.formData()

  const rawData = {
    email: formData.get('email') as string,
    role: formData.get('role') as 'MEMBER' | 'PICNIC_ADMIN',
    familyId: formData.get('familyId') as string | undefined,
  }

  const result = createInvitationSchema.safeParse(rawData)
  if (!result.success) {
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )
  }

  // If family head, override familyId with their family
  const finalFamilyId = familyId || result.data.familyId || null

  // Check if already invited
  const { data: existing } = await supabase
    .from('invitations')
    .select('id')
    .eq('email', result.data.email)
    .eq('status', 'PENDING')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle()

  if (existing) {
    return NextResponse.json(
      { error: { form: ['User already has a pending invitation'] } },
      { status: 400 }
    )
  }

  const created = await createHashedInvitation({
    email: result.data.email,
    role: result.data.role,
    invitedBy: user.id,
    familyId: finalFamilyId,
  })

  if ('error' in created) {
    return NextResponse.json({ error: created.error }, { status: 400 })
  }

  // TODO: Send invitation email with created.rawToken (never persist plaintext)
  // await sendInvitationEmail(result.data.email, created.rawToken, result.data.role)

  return NextResponse.json({ success: true, invitation: created.invitation })
}
