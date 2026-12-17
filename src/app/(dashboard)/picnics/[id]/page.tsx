import { getCurrentUser } from '@/modules/auth/actions'
import { getPicnicById } from '@/modules/picnics/actions'
import { PicnicDetail } from '@/components/picnics/PicnicDetail'
import { notFound, redirect } from 'next/navigation'

interface Props {
  params: Promise<{ id: string }>
}

export default async function PicnicPage({ params }: Props) {
  const { id } = await params
  const userData = await getCurrentUser()

  if (!userData.user) {
    redirect('/auth/signin')
  }

  const { data, error } = await getPicnicById(id)

  if (error || !data) {
    notFound()
  }

  return <PicnicDetail picnic={data} userId={userData.user.id} />
}