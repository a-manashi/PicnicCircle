import { notFound } from 'next/navigation'
import AcceptInvitationForm from './AcceptInvitationForm'
import { findPendingInvitationByRawToken } from '@/lib/security/invitations'

export default async function AcceptInvitationContent({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token } = await searchParams

  if (!token) {
    notFound()
  }

  const invitation = await findPendingInvitationByRawToken(token)

  if (!invitation) {
    notFound()
  }

  return <AcceptInvitationForm token={token} invitationEmail={invitation.email} />
}
