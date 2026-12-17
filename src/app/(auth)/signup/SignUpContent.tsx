import SignUpForm from './SignUpForm'
import { findPendingInvitationByRawToken } from '@/lib/security/invitations'

export default async function SignUpContent({
  redirect,
  token,
}: {
  redirect: string
  token?: string
}) {
  let invitationValid = false
  let invitationEmail = ''

  if (token) {
    const invitation = await findPendingInvitationByRawToken(token)
    if (invitation) {
      invitationValid = true
      invitationEmail = invitation.email
    }
  }

  return (
    <SignUpForm
      redirect={redirect}
      invitationToken={token}
      invitationValid={invitationValid}
      invitationEmail={invitationEmail}
    />
  )
}
