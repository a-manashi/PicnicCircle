'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import {
  applyInvitationMembership,
  claimInvitationByRawToken,
  createHashedInvitation,
  rotateInvitationToken,
} from '@/lib/security/invitations'
import { checkSharedRateLimit } from '@/lib/security/rate-limit'

const signInSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

const signUpSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  invitationToken: z.string().optional(),
})

export async function signIn(formData: FormData) {
  const supabase = await createClient()
  const rawData = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const result = signInSchema.safeParse(rawData)
  if (!result.success) {
    return { error: result.error.flatten().fieldErrors }
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: result.data.email,
    password: result.data.password,
  })

  if (error) {
    return { error: { form: [error.message] } }
  }

  redirect('/dashboard')
}

export async function signUp(formData: FormData) {
  const supabase = await createClient()
  const rawData = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
    fullName: formData.get('fullName') as string,
    invitationToken: formData.get('invitationToken') as string | undefined,
  }

  const result = signUpSchema.safeParse(rawData)
  if (!result.success) {
    return { error: result.error.flatten().fieldErrors }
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
    return { error: { form: [error.message] } }
  }

  // If there's an invitation token, accept it
  if (result.data.invitationToken && data.user) {
    await acceptInvitation(result.data.invitationToken, data.user.id)
  }

  redirect('/auth/verify-email')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/auth/signin')
}

export async function requestPasswordReset(formData: FormData) {
  const email = formData.get('email') as string

  if (!email || !z.string().email().safeParse(email).success) {
    return { error: 'Invalid email address' }
  }

  const { allowed } = await checkSharedRateLimit(
    'auth.request-password-reset',
    'server-action',
    email
  )
  if (!allowed) {
    return { error: 'Too many requests. Please try again later.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/reset-password`,
  })

  // Always return a generic success to avoid account enumeration.
  if (error) {
    console.error('Password reset request failed:', error.message)
  }

  return { success: 'If an account exists for that email, a reset link has been sent' }
}

export async function resetPassword(formData: FormData) {
  const supabase = await createClient()
  const password = formData.get('password') as string
  const confirmPassword = formData.get('confirmPassword') as string

  if (password !== confirmPassword) {
    return { error: 'Passwords do not match' }
  }

  if (password.length < 8) {
    return { error: 'Password must be at least 8 characters' }
  }

  const { error } = await supabase.auth.updateUser({ password })

  if (error) {
    return { error: error.message }
  }

  redirect('/dashboard?password=reset')
}

export async function acceptInvitation(token: string, userId?: string) {
  const supabase = await createClient()

  let resolvedUserId = userId
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!resolvedUserId) {
    resolvedUserId = user?.id
  }

  if (!resolvedUserId) {
    return { error: 'User not authenticated' }
  }

  const claimed = await claimInvitationByRawToken(token)
  if ('error' in claimed) {
    return { error: claimed.error }
  }

  if (user?.email && user.email.toLowerCase() !== claimed.invitation.email.toLowerCase()) {
    return { error: 'Invitation email does not match your account' }
  }

  const applied = await applyInvitationMembership(claimed.invitation, resolvedUserId)
  if (applied.error) {
    return { error: applied.error }
  }

  return { success: true }
}

export async function createInvitation(formData: FormData) {
  const email = formData.get('email') as string
  const role = formData.get('role') as 'MEMBER' | 'PICNIC_ADMIN'
  const familyId = formData.get('familyId') as string | undefined
  const picnicId = formData.get('picnicId') as string | undefined

  return createInvitationInternal({ email, role, familyId, picnicId })
}

export async function createInvitationInternal(input: {
  email: string
  role: 'MEMBER' | 'PICNIC_ADMIN'
  familyId?: string
  picnicId?: string
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return { error: { form: ['Not authenticated'] } }
  }

  // Check if user can create invitations (SUPER_ADMIN or PICNIC_ADMIN or family head)
  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  const canInvite = roles?.some(r => ['SUPER_ADMIN', 'PICNIC_ADMIN'].includes(r.role))

  if (!canInvite) {
    // Check if family head
    const { data: familyHead } = await supabase
      .from('family_members')
      .select('family_id')
      .eq('user_id', user.id)
      .eq('role', 'HEAD')
      .single()

    if (!familyHead) {
      return { error: { form: ['Not authorized to send invitations'] } }
    }
  }

  const { email, role, familyId, picnicId } = input

  if (!email || !z.string().email().safeParse(email).success) {
    return { error: { form: ['Invalid email address'] } }
  }

  if (!['MEMBER', 'PICNIC_ADMIN'].includes(role)) {
    return { error: { form: ['Invalid role'] } }
  }

  // Check if already invited
  const { data: existing } = await supabase
    .from('invitations')
    .select('id')
    .eq('email', email)
    .eq('status', 'PENDING')
    .gt('expires_at', new Date().toISOString())
    .single()

  if (existing) {
    return { error: { form: ['User already has a pending invitation'] } }
  }

  void picnicId

  const created = await createHashedInvitation({
    email,
    role,
    invitedBy: user.id,
    familyId: familyId || null,
  })

  if ('error' in created) {
    return { error: { form: [created.error] } }
  }

  // TODO: Send invitation email with created.rawToken (never persist plaintext)
  // await sendInvitationEmail(email, created.rawToken, role)

  return { success: true, invitation: created.invitation }
}

export async function revokeInvitation(invitationId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  const { error } = await supabase
    .from('invitations')
    .update({ status: 'REVOKED' })
    .eq('id', invitationId)
    .eq('invited_by', user.id)

  if (error) {
    return { error: error.message }
  }

  return { success: true }
}

export async function resendInvitation(invitationId: string): Promise<{ success: true } | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  const { data: invitation, error } = await supabase
    .from('invitations')
    .select('*')
    .eq('id', invitationId)
    .eq('invited_by', user.id)
    .single()

  if (error || !invitation) {
    return { error: 'Invitation not found' }
  }

  if (invitation.status !== 'PENDING' && invitation.status !== 'EXPIRED') {
    return { error: 'Only pending or expired invitations can be resent' }
  }

  const rotated = await rotateInvitationToken(invitationId)
  if ('error' in rotated) {
    return { error: rotated.error }
  }

  // TODO: Resend invitation email with rotated.rawToken
  // await sendInvitationEmail(invitation.email, rotated.rawToken, invitation.role)

  return { success: true }
}

export async function getCurrentUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return { user: null, profile: null, roles: [], families: [] }
  }

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  // Get user roles
  const { data: roles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  // Get user families
  const { data: familyMembers } = await supabase
    .from('family_members')
    .select('family_id, role')
    .eq('user_id', user.id)

  const families = familyMembers?.map(fm => fm.family_id) || []

  return {
    user,
    profile,
    roles: roles?.map(r => r.role) || [],
    families
  }
}