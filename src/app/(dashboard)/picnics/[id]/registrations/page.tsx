import { getCurrentUser } from '@/modules/auth/actions'
import { getPicnicById } from '@/modules/picnics/actions'
import { getFamilyRegistrationsForPicnicAction } from '@/modules/registrations/actions'
import { RegistrationsView } from '@/components/registrations/RegistrationsView'
import { notFound, redirect } from 'next/navigation'

interface Props {
  params: Promise<{ id: string }>
}

export default async function PicnicRegistrationsPage({ params }: Props) {
  const { id } = await params
  const userData = await getCurrentUser()

  if (!userData.user) {
    redirect('/auth/signin')
  }

  const { data: picnic, error: picnicError } = await getPicnicById(id)

  if (picnicError || !picnic) {
    notFound()
  }

  const registrations = await getFamilyRegistrationsForPicnicAction(id)

  return <RegistrationsView picnic={picnic} registrations={registrations || []} userId={userData.user.id} />
}