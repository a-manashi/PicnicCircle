import { getCurrentUser } from '@/modules/auth/actions'
import { getFamilyById } from '@/modules/families/actions'
import { getFamilyMembers } from '@/modules/members/actions'
import { FamilyDetail } from '@/components/families/FamilyDetail'
import { notFound, redirect } from 'next/navigation'

interface Props {
  params: Promise<{ id: string }>
}

export default async function FamilyDetailPage({ params }: Props) {
  const { id } = await params
  const user = await getCurrentUser()

  if (!user) {
    redirect('/auth/signin')
  }

  const { family, error: familyError } = await getFamilyById(id)

  if (familyError || !family) {
    notFound()
  }

  const { members, error: membersError } = await getFamilyMembers(id)

  if (membersError) {
    console.error('Error fetching family members:', membersError)
  }

  return <FamilyDetail family={family} members={members || []} />
}