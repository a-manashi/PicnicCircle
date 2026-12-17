import { getCurrentUser } from '@/modules/auth/actions'
import { getPicnics } from '@/modules/picnics/actions'
import { PicnicsList } from '@/components/picnics/PicnicsList'
import { redirect } from 'next/navigation'

export default async function PicnicsPage() {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/auth/signin')
  }

  const { data, error } = await getPicnics({ upcoming: true })

  if (error) {
    console.error('Error fetching picnics:', error)
  }

  return <PicnicsList picnics={data?.picnics || []} />
}