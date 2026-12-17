import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { acceptInvitationSchema } from '@/modules/auth/validations'
import { enforceRateLimit } from '@/lib/security/rate-limit'
import {
  applyInvitationMembership,
  claimInvitationByRawToken,
  findPendingInvitationByRawToken,
} from '@/lib/security/invitations'

export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const token = formData.get('token') as string

  const limited = await enforceRateLimit(request, 'auth.accept-invitation', token)
  if (limited) return limited

  const supabase = await createClient()

  const rawData = {
    token,
    password: formData.get('password') as string,
    confirmPassword: formData.get('confirmPassword') as string,
    fullName: formData.get('fullName') as string,
  }

  const result = acceptInvitationSchema.safeParse(rawData)
  if (!result.success) {
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )
  }

  // Peek without claiming so signup uses the invited email.
  const pending = await findPendingInvitationByRawToken(result.data.token)
  if (!pending) {
    return NextResponse.json(
      { error: { form: ['Invalid or expired invitation'] } },
      { status: 400 }
    )
  }

  const { data, error } = await supabase.auth.signUp({
    email: pending.email,
    password: result.data.password,
    options: {
      data: {
        full_name: result.data.fullName,
      },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
    },
  })

  if (error) {
    return NextResponse.json(
      { error: { form: ['Unable to accept invitation'] } },
      { status: 400 }
    )
  }

  if (!data.user) {
    return NextResponse.json(
      { error: { form: ['Failed to create user'] } },
      { status: 400 }
    )
  }

  const claimed = await claimInvitationByRawToken(result.data.token)
  if ('error' in claimed) {
    return NextResponse.json(
      { error: { form: [claimed.error] } },
      { status: 400 }
    )
  }

  const applied = await applyInvitationMembership(claimed.invitation, data.user.id)
  if (applied.error) {
    return NextResponse.json(
      { error: { form: [applied.error] } },
      { status: 400 }
    )
  }

  return NextResponse.json({ success: true })
}
