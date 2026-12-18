import { getCurrentUser } from '@/modules/auth/actions'
import { getFamiliesForUser } from '@/modules/families/actions'
import { getPicnics } from '@/modules/picnics/actions'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Calendar, Users, DollarSign, MessageSquare, Vote, Plus, ArrowRight, ClipboardList } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { format, parseISO } from 'date-fns'

export default async function DashboardPage() {
  const userData = await getCurrentUser()

  if (!userData.user) {
    redirect('/auth/signin')
  }

  const [familiesResult, picnicsResult] = await Promise.all([
    getFamiliesForUser(),
    getPicnics({ upcoming: true, limit: 5 }),
  ])

  const families = familiesResult.families || []
  const picnics = picnicsResult.data?.picnics || []

  const formatDate = (dateStr: string) => {
    try {
      return format(parseISO(dateStr), 'MMM d, yyyy')
    } catch {
      return dateStr
    }
  }

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Welcome back, {userData.profile?.full_name || userData.user?.user_metadata?.full_name || 'User'}</h1>
        <p className="text-muted-foreground mt-1">Here&apos;s what&apos;s happening with your Picnic Circle</p>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Families</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{families.length}</div>
            <p className="text-xs text-muted-foreground">Families you belong to</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Upcoming Picnics</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{picnics.length}</div>
            <p className="text-xs text-muted-foreground">Picnics scheduled</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Finance</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹0</div>
            <p className="text-xs text-muted-foreground">Total contributions</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Memories</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">Shared memories</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-6">
              <Link href="/dashboard/picnics/new" className="flex flex-col items-center gap-3 h-full">
                <div className="p-3 bg-primary/10 rounded-full">
                  <Plus className="h-6 w-6 text-primary" />
                </div>
                <div className="text-center">
                  <p className="font-medium">Create Picnic</p>
                  <p className="text-sm text-muted-foreground">Plan a new family picnic</p>
                </div>
              </Link>
            </CardContent>
          </Card>
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-6">
              <Link href="/dashboard/families/new" className="flex flex-col items-center gap-3 h-full">
                <div className="p-3 bg-green/10 rounded-full">
                  <Users className="h-6 w-6 text-green-600" />
                </div>
                <div className="text-center">
                  <p className="font-medium">Create Family</p>
                  <p className="text-sm text-muted-foreground">Start a new family group</p>
                </div>
              </Link>
            </CardContent>
          </Card>
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-6">
              <Link href="/dashboard/finance" className="flex flex-col items-center gap-3 h-full">
                <div className="p-3 bg-amber/10 rounded-full">
                  <DollarSign className="h-6 w-6 text-amber-600" />
                </div>
                <div className="text-center">
                  <p className="font-medium">Manage Finance</p>
                  <p className="text-sm text-muted-foreground">View contributions & expenses</p>
                </div>
              </Link>
            </CardContent>
          </Card>
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-6">
              <Link href="/dashboard/polls/new" className="flex flex-col items-center gap-3 h-full">
                <div className="p-3 bg-purple/10 rounded-full">
                  <Vote className="h-6 w-6 text-purple-600" />
                </div>
                <div className="text-center">
                  <p className="font-medium">Create Poll</p>
                  <p className="text-sm text-muted-foreground">Gather family opinions</p>
                </div>
              </Link>
            </CardContent>
          </Card>
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-6">
              <Link href="/dashboard/registrations" className="flex flex-col items-center gap-3 h-full">
                <div className="p-3 bg-blue/10 rounded-full">
                  <ClipboardList className="h-6 w-6 text-blue-600" />
                </div>
                <div className="text-center">
                  <p className="font-medium">My Registrations</p>
                  <p className="text-sm text-muted-foreground">View family registrations</p>
                </div>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Upcoming Picnics */}
      {(picnics.length > 0 || families.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Upcoming Picnics */}
          {picnics.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Upcoming Picnics</CardTitle>
                  <Link href="/dashboard/picnics" className="text-sm text-primary hover:underline flex items-center gap-1">
                    View all
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {picnics.slice(0, 5).map((picnic) => (
                  <Link
                    key={picnic.id}
                    href={`/dashboard/picnics/${picnic.id}`}
                    className="flex items-center gap-4 p-3 hover:bg-accent rounded-lg transition-colors"
                  >
                    <div className="p-2 bg-primary/10 rounded-lg">
                      <Calendar className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{picnic.name}</p>
                      <p className="text-sm text-muted-foreground">{picnic.family.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">{formatDate(picnic.start_date)}</p>
                      <Badge variant={picnic.status === 'PUBLISHED' ? 'default' : 'outline'} className="capitalize text-xs">
                        {picnic.status.toLowerCase()}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Your Families */}
          {families.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Your Families</CardTitle>
                  <Link href="/dashboard/families" className="text-sm text-primary hover:underline flex items-center gap-1">
                    View all
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {families.slice(0, 5).map((family) => (
                  <Link
                    key={family.id}
                    href={`/dashboard/families/${family.id}`}
                    className="flex items-center gap-4 p-3 hover:bg-accent rounded-lg transition-colors"
                  >
                    <div className="p-2 bg-green/10 rounded-lg">
                      <Users className="h-5 w-5 text-green-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{family.name}</p>
                      <p className="text-sm text-muted-foreground">{family.member_count} members</p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline" className="capitalize text-xs">
                        {family.user_role.toLowerCase()}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Empty state when no picnics */}
          {picnics.length === 0 && families.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Upcoming Picnics</CardTitle>
              </CardHeader>
              <CardContent className="py-12 text-center">
                <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No upcoming picnics</h3>
                <p className="text-muted-foreground mb-4">Plan your first family picnic!</p>
                <Link href="/dashboard/picnics/new">
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Picnic
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}

          {/* Empty state when no families */}
          {families.length === 0 && picnics.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Your Families</CardTitle>
              </CardHeader>
              <CardContent className="py-12 text-center">
                <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No families yet</h3>
                <p className="text-muted-foreground mb-4">Create or join a family to get started.</p>
                <Link href="/dashboard/families/new">
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Family
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}

          {/* Empty state for both */}
          {picnics.length === 0 && families.length === 0 && (
            <Card className="lg:col-span-2">
              <CardContent className="py-16 text-center">
                <Users className="h-16 w-16 mx-auto text-muted-foreground mb-6" />
                <h2 className="text-2xl font-bold mb-2">Welcome to Picnic Circle!</h2>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Get started by creating a family or planning your first picnic.
                </p>
                <div className="flex gap-4 justify-center">
                  <Link href="/dashboard/families/new">
                    <Button size="lg">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Family
                    </Button>
                  </Link>
                  <Link href="/dashboard/picnics/new">
                    <Button size="lg" variant="outline">
                      <Calendar className="h-4 w-4 mr-2" />
                      Plan Picnic
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}