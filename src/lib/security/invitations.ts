import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { generateInvitationToken, hashInvitationToken } from '@/lib/security/tokens'
import type { Invitation, UserRole } from '@/lib/supabase/types'

export type PublicInvitation = Omit<Invitation, 'token_hash'> & {
  /** Raw token — only present immediately after creation for delivery. */
  token?: string
}

export async function createHashedInvitation(params: {
  email: string
  role: UserRole
  invitedBy: string
  familyId?: string | null
  expiresAt?: string
}): Promise<{ invitation: PublicInvitation; rawToken: string } | { error: string }> {
  const supabase = await createClient()
  const rawToken = generateInvitationToken()
  const tokenHash = hashInvitationToken(rawToken)
  const expiresAt =
    params.expiresAt ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

  const { data, error } = await supabase
    .from('invitations')
    .insert({
      email: params.email,
      role: params.role,
      invited_by: params.invitedBy,
      family_id: params.familyId ?? null,
      token_hash: tokenHash,
      expires_at: expiresAt,
      status: 'PENDING',
    })
    .select('id, email, family_id, invited_by, role, expires_at, status, accepted_at, created_at')
    .single()

  if (error || !data) {
    return { error: error?.message || 'Failed to create invitation' }
  }

  return {
    rawToken,
    invitation: {
      ...data,
      token: rawToken,
    },
  }
}

export async function findPendingInvitationByRawToken(
  rawToken: string
): Promise<Invitation | null> {
  const supabase = await createClient()
  const tokenHash = hashInvitationToken(rawToken)

  const { data } = await supabase
    .from('invitations')
    .select('*')
    .eq('token_hash', tokenHash)
    .eq('status', 'PENDING')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle()

  return data
}

/**
 * Atomically claim an invitation by raw token.
 * Uses SECURITY DEFINER RPC to prevent double-accept races.
 */
export async function claimInvitationByRawToken(
  rawToken: string
): Promise<{ invitation: Invitation } | { error: string }> {
  const admin = createAdminClient()
  const tokenHash = hashInvitationToken(rawToken)

  const { data, error } = await admin.rpc('claim_invitation_by_token_hash', {
    p_token_hash: tokenHash,
  })

  if (error || !data) {
    return { error: 'Invalid or expired invitation' }
  }

  return { invitation: data as Invitation }
}

export async function rotateInvitationToken(invitationId: string): Promise<
  | { rawToken: string; expiresAt: string }
  | { error: string }
> {
  const supabase = await createClient()
  const rawToken = generateInvitationToken()
  const tokenHash = hashInvitationToken(rawToken)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

  const { data, error } = await supabase
    .from('invitations')
    .update({
      token_hash: tokenHash,
      expires_at: expiresAt,
      status: 'PENDING',
    })
    .eq('id', invitationId)
    .in('status', ['PENDING', 'EXPIRED'])
    .select('id')
    .maybeSingle()

  if (error) {
    return { error: error.message }
  }

  if (!data) {
    return { error: 'Invitation cannot be resent' }
  }

  return { rawToken, expiresAt }
}

export async function applyInvitationMembership(
  invitation: Invitation,
  userId: string
): Promise<{ error?: string }> {
  const supabase = await createClient()

  const { error: roleError } = await supabase.from('user_roles').insert({
    user_id: userId,
    role: invitation.role === 'SUPER_ADMIN' ? 'MEMBER' : invitation.role,
    assigned_by: invitation.invited_by,
  })

  // Never allow invitation acceptance to grant SUPER_ADMIN.
  if (roleError && roleError.code !== '23505') {
    return { error: roleError.message }
  }

  if (invitation.family_id) {
    const { error: familyError } = await supabase.from('family_members').insert({
      family_id: invitation.family_id,
      user_id: userId,
      role: 'DEPENDENT',
    })

    if (familyError && familyError.code !== '23505') {
      return { error: familyError.message }
    }
  }

  return {}
}
