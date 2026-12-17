import { getCurrentUser } from '@/modules/auth/actions'
import { getFamiliesForUser } from '@/modules/families/actions'
import { FamiliesList } from '@/components/families/FamiliesList'
import { redirect } from 'next/navigation'

export default async function FamiliesPage() {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/auth/signin')
  }

  const { families, error } = await getFamiliesForUser()

  if (error) {
    console.error('Error fetching families:', error)
  }

  return <FamiliesList families={families || []} />
}