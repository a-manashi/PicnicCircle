import { getCurrentUser } from '@/modules/auth/actions'
import { getFamiliesForUser } from '@/modules/families/actions'
import { getPicnics } from '@/modules/picnics/actions'
import { getFamilyRegistrationsForPicnicAction } from '@/modules/registrations/actions'
import { RegistrationsDashboardClient } from './RegistrationsDashboardClient'
import { redirect } from 'next/navigation'

interface RegistrationData {
  id: string
  family_id: string
  family_name: string
  status: string
  total_adults: number
  total_children: number
  participant_count?: number
  dietary_notes?: string
  transport_needed?: boolean
}

interface PicnicData {
  id: string
  name: string
  status: string
  family: { name: string }
  start_date: string
  location?: string
}

interface FlatRegistration {
  picnic: PicnicData
  registrations: RegistrationData[]
}

export default async function RegistrationsDashboardPage() {
  const userData = await getCurrentUser()

  if (!userData.user) {
    redirect('/auth/signin')
  }

  const familiesResult = await getFamiliesForUser()
  const families = familiesResult.families || []

  const picnicsResult = await getPicnics({ upcoming: true, limit: 50 })
  const picnics = picnicsResult.data?.picnics || []

  const familyIds = families.map(f => f.id)

  const registrationsPromises = picnics.map(async (picnic) => {
    if (familyIds.length === 0) return { picnic, registrations: [] }

    const regs = await getFamilyRegistrationsForPicnicAction(picnic.id)
    if (!regs || regs.length === 0) {
      return { picnic, registrations: [] }
    }

    const familyRegs = regs.filter(r => familyIds.includes(r.family_id))
    if (familyRegs.length === 0) {
      return { picnic, registrations: [] }
    }

    return { picnic, registrations: familyRegs }
  })

  const allRegistrationsResults = await Promise.all(registrationsPromises)

  const flatRegistrations: FlatRegistration[] = allRegistrationsResults
    .flatMap((result) => Array.isArray(result) ? result : [result])
    .filter((r) => r.registrations.length > 0)

  return (
    <RegistrationsDashboardClient
      initialFamilies={families}
      initialPicnics={picnics}
      initialFlatRegistrations={flatRegistrations}
    />
  )
}