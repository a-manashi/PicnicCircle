import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { signUpSchema } from '@/modules/auth/validations'
import { enforceRateLimit } from '@/lib/security/rate-limit'
import {
  applyInvitationMembership,
  claimInvitationByRawToken,
} from '@/lib/security/invitations'
import type { SupabaseClient } from '@supabase/supabase-js'

type AppSupabaseClient = SupabaseClient

export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const email = formData.get('email') as string

  const limited = await enforceRateLimit(request, 'auth.signup', email)
  if (limited) return limited

  const supabase = await createClient()

  const password = formData.get('password') as string
  const confirmPassword = (formData.get('confirmPassword') as string | null) || password

  const result = signUpSchema.safeParse({
    email,
    password,
    confirmPassword,
    fullName: formData.get('fullName') as string,
    invitationToken: formData.get('invitationToken') as string | undefined,
  })
  if (!result.success) {
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )
  }

  // Public signup without invitation is not allowed.
  if (!result.data.invitationToken) {
    return NextResponse.json(
      { error: { form: ['An invitation is required to create an account'] } },
      { status: 403 }
    )
  }

  const { data, error } = await supabase.auth.signUp({
    email: result.data.email,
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
      { error: { form: ['Unable to create account'] } },
      { status: 400 }
    )
  }

  if (result.data.invitationToken && data.user) {
    const acceptResult = await acceptInvitationInternal(
      supabase,
      result.data.invitationToken,
      data.user.id,
      result.data.email
    )
    if ('error' in acceptResult) {
      return NextResponse.json(
        { error: { form: [acceptResult.error] } },
        { status: 400 }
      )
    }
  }

  return NextResponse.json({ success: true, user: data.user })
}

async function acceptInvitationInternal(
  _supabase: AppSupabaseClient,
  token: string,
  userId: string,
  email: string
): Promise<{ success: true } | { error: string }> {
  const claimed = await claimInvitationByRawToken(token)
  if ('error' in claimed) {
    return { error: claimed.error }
  }

  if (claimed.invitation.email.toLowerCase() !== email.toLowerCase()) {
    return { error: 'Invitation email does not match your account' }
  }

  const applied = await applyInvitationMembership(claimed.invitation, userId)
  if (applied.error) {
    return { error: applied.error }
  }

  return { success: true }
}
