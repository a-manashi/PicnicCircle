import { getCurrentUser } from '@/modules/auth/actions'
import { getFamiliesForUser } from '@/modules/families/actions'
import { PicnicCreateForm } from '@/components/picnics/PicnicCreateForm'
import { redirect } from 'next/navigation'

export default async function NewPicnicPage() {
  const userData = await getCurrentUser()

  if (!userData.user) {
    redirect('/auth/signin')
  }

  const result = await getFamiliesForUser()

  if (result.error) {
    console.error('Error fetching families:', result.error)
  }

  return <PicnicCreateForm families={result.families || []} />
}