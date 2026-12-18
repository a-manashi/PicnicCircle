'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Calendar, Users, Clock, CheckCircle, XCircle, Plus, Eye, FileText, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { format, parseISO } from 'date-fns'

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

interface FamilyData {
  id: string
  name: string
}

interface PicnicDataList {
  id: string
  name: string
  status: string
  family: { name: string }
  start_date: string
  location?: string
}

interface RegistrationsDashboardClientProps {
  initialFamilies: FamilyData[]
  initialPicnics: PicnicDataList[]
  initialFlatRegistrations: FlatRegistration[]
}

export function RegistrationsDashboardClient({
  initialFamilies,
  initialPicnics,
  initialFlatRegistrations
}: RegistrationsDashboardClientProps) {
  const router = useRouter()
  const families = initialFamilies
  const picnics = initialPicnics
  const flatRegistrations = initialFlatRegistrations

  const STATUS_BADGES: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    DRAFT: 'outline',
    CONFIRMED: 'default',
    CANCELLED: 'destructive',
  }

  const STATUS_LABELS: Record<string, string> = {
    DRAFT: 'Draft',
    CONFIRMED: 'Confirmed',
    CANCELLED: 'Cancelled',
  }

  const PICNIC_STATUS_BADGES: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    DRAFT: 'outline',
    PUBLISHED: 'default',
    COMPLETED: 'secondary',
    CANCELLED: 'destructive',
  }

  const formatShortDate = (dateStr: string) => {
    try {
      return format(parseISO(dateStr), 'MMM d, yyyy')
    } catch {
      return dateStr
    }
  }

  const getStatusBadge = (status: string) => (
    <Badge variant={STATUS_BADGES[status] || 'default'} className="capitalize text-sm">
      {STATUS_LABELS[status] || status}
    </Badge>
  )

  const getPicnicStatusBadge = (status: string) => (
    <Badge variant={PICNIC_STATUS_BADGES[status] || 'default'} className="capitalize text-xs">
      {status.toLowerCase()}
    </Badge>
  )

  const handleNavigate = (href: string) => {
    router.push(href)
  }

  if (families.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Registrations</h1>
          <p className="text-muted-foreground mt-1">View and manage your family&apos;s picnic registrations</p>
        </div>

        <Card>
          <CardContent className="py-16 text-center">
            <Users className="h-16 w-16 mx-auto text-muted-foreground mb-6" />
            <h2 className="text-2xl font-bold mb-2">No Families Yet</h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              You need to be part of a family to view and manage registrations.
              Create or join a family to get started.
            </p>
            <Link href="/dashboard/families/new">
              <Button size="lg">
                <Plus className="h-4 w-4 mr-2" />
                Create Family
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (flatRegistrations.length === 0 && picnics.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Registrations</h1>
          <p className="text-muted-foreground mt-1">View and manage your family&apos;s picnic registrations</p>
        </div>

        <Card>
          <CardContent className="py-16 text-center">
            <Calendar className="h-16 w-16 mx-auto text-muted-foreground mb-6" />
            <h2 className="text-2xl font-bold mb-2">No Upcoming Picnics</h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              There are no upcoming picnics for your families yet.
              Plan a picnic to get started with registrations.
            </p>
            <Link href="/dashboard/picnics/new">
              <Button size="lg">
                <Plus className="h-4 w-4 mr-2" />
                Create Picnic
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Registrations</h1>
          <p className="text-muted-foreground mt-1">
            View and manage your family&apos;s picnic registrations
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/picnics/new">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Picnic
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Registrations</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {flatRegistrations.reduce((sum, r) => sum + r.registrations.length, 0)}
            </div>
            <p className="text-xs text-muted-foreground">Across all picnics</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Confirmed</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {flatRegistrations.reduce((sum, r) => sum + r.registrations.filter((reg: { status: string }) => reg.status === 'CONFIRMED').length, 0)}
            </div>
            <p className="text-xs text-muted-foreground">Ready to go</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Drafts</CardTitle>
            <Clock className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              {flatRegistrations.reduce((sum, r) => sum + r.registrations.filter((reg: { status: string }) => reg.status === 'DRAFT').length, 0)}
            </div>
            <p className="text-xs text-muted-foreground">Need confirmation</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cancelled</CardTitle>
            <XCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {flatRegistrations.reduce((sum, r) => sum + r.registrations.filter((reg: { status: string }) => reg.status === 'CANCELLED').length, 0)}
            </div>
            <p className="text-xs text-muted-foreground">Won&apos;t be attending</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Select defaultValue="all" onValueChange={() => {}}>
                <SelectTrigger className="w-full">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Select defaultValue="all" onValueChange={() => {}}>
                <SelectTrigger className="w-full">
                  <Calendar className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="All Picnics" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Picnics</SelectItem>
                  {picnics.map(picnic => (
                    <SelectItem key={picnic.id} value={picnic.id}>
                      {picnic.name} ({formatShortDate(picnic.start_date)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 sm:w-64">
              <Input
                placeholder="Search families..."
                className="h-10"
                style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 24 24\' stroke-width=1.5 stroke=\'currentColor\'%3E%3Cpath stroke-linecap=\'round\' stroke-linejoin=\'round\' d=\'m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z\'/%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'left 12px center', paddingLeft: '40px' }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Registrations by Picnic */}
      {flatRegistrations.length > 0 ? (
        <div className="space-y-6">
          {flatRegistrations.map(({ picnic, registrations }) => (
            <Card key={picnic.id} className="overflow-hidden">
              {/* Picnic Header */}
              <CardHeader className="bg-muted/50 border-b pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <Link
                      href={`/dashboard/picnics/${picnic.id}`}
                      className="text-sm text-muted-foreground hover:underline mb-2 inline-block"
                    >
                      View Picnic Details
                    </Link>
                    <div className="flex items-center gap-3 flex-wrap">
                      <h2 className="text-xl font-bold tracking-tight">{picnic.name}</h2>
                      {getPicnicStatusBadge(picnic.status)}
                    </div>
                    <p className="text-muted-foreground mt-1">{picnic.family.name} · {families.find(f => f.id === registrations[0]?.family_id)?.name || 'Family'}</p>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>{formatShortDate(picnic.start_date)}</span>
                    </div>
                    {picnic.location && (
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <span className="hidden sm:inline">📍</span>
                        <span className="truncate max-w-[200px]">{picnic.location}</span>
                      </div>
                    )}
                    <Link href={`/dashboard/picnics/${picnic.id}/registrations`}>
                      <Button variant="ghost" size="sm">
                        <Eye className="h-4 w-4 mr-1" />
                        View All
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardHeader>

              {/* Registrations List */}
              <CardContent className="p-0">
                <div className="divide-y">
                  {registrations.map((reg: { status: string; id: string; family_name: string; total_adults: number; total_children: number; participant_count?: number; dietary_notes?: string; transport_needed?: boolean }) => (
                    <div
                      key={reg.id}
                      className="p-4 hover:bg-accent/50 transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className="p-3 bg-primary/10 rounded-lg">
                            <Users className="h-6 w-6 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">{reg.family_name}</p>
                            <p className="text-sm text-muted-foreground">
                              {reg.total_adults} adults, {reg.total_children} children · {reg.participant_count || 0} participants
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 flex-wrap">
                          {getStatusBadge(reg.status)}
                          <div className="flex gap-2">
                            {reg.status === 'DRAFT' && (
                              <>
                                <Button variant="outline" size="sm" onClick={() => handleNavigate(`/dashboard/picnics/${picnic.id}/registrations`)}>
                                  Edit
                                </Button>
                                <Button variant="default" size="sm" onClick={() => handleNavigate(`/dashboard/picnics/${picnic.id}/registrations`)}>
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Confirm
                                </Button>
                              </>
                            )}
                            {reg.status === 'CONFIRMED' && (
                              <>
                                <Button variant="outline" size="sm" onClick={() => handleNavigate(`/dashboard/picnics/${picnic.id}/registrations`)}>
                                  Edit
                                </Button>
                                <Button variant="destructive" size="sm" onClick={() => handleNavigate(`/dashboard/picnics/${picnic.id}/registrations`)}>
                                  <XCircle className="h-3 w-3 mr-1" />
                                  Cancel
                                </Button>
                              </>
                            )}
                            <Button variant="ghost" size="sm" onClick={() => handleNavigate(`/dashboard/picnics/${picnic.id}/registrations`)}>
                              <Eye className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>

                      {reg.dietary_notes && (
                        <div className="mt-3 ml-10 p-3 bg-muted/50 rounded-lg border-l-2 border-primary">
                          <p className="text-sm text-muted-foreground">Dietary notes: {reg.dietary_notes}</p>
                        </div>
                      )}

                      {reg.transport_needed && (
                        <div className="mt-2 ml-10 flex items-center gap-2 text-sm text-blue-600">
                          <span>🚌</span> Transport needed
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-16 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No registrations yet</h3>
            <p className="text-muted-foreground mb-4">
              Your families haven&apos;t registered for any upcoming picnics.
            </p>
            <div className="flex gap-4 justify-center">
              <Link href="/dashboard/picnics/new">
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Picnic
                </Button>
              </Link>
              <Link href="/dashboard/picnics">
                <Button variant="outline">
                  <Calendar className="h-4 w-4 mr-2" />
                  Browse Picnics
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}