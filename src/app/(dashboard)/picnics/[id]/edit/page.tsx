import { getCurrentUser } from '@/modules/auth/actions'
import { getPicnicById } from '@/modules/picnics/actions'
import { PicnicEditForm } from '@/components/picnics/PicnicEditForm'
import { notFound, redirect } from 'next/navigation'

interface Props {
  params: Promise<{ id: string }>
}

export default async function PicnicEditPage({ params }: Props) {
  const { id } = await params
  const userData = await getCurrentUser()

  if (!userData.user) {
    redirect('/auth/signin')
  }

  const { data, error } = await getPicnicById(id)

  if (error || !data) {
    notFound()
  }

  return <PicnicEditForm picnic={data} />
}