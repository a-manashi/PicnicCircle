'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Calendar, MapPin, Users, Clock, AlertCircle, CheckCircle, XCircle, MinusCircle, Edit, Trash2, MoreHorizontal, Share2, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { submitRsvpAction } from '@/modules/picnics/actions'
import { toast } from 'sonner'
import { format, parseISO } from 'date-fns'

interface Member {
  id: string
  full_name: string
  email: string
  avatar_url: string | null
}

interface Rsvp {
  id: string
  picnic_id: string
  member_id: string
  status: 'GOING' | 'NOT_GOING' | 'MAYBE'
  adults_count: number
  children_count: number
  dietary_notes: string | null
  created_at: string
  updated_at: string
  member: Member
}

interface Contribution {
  id: string
  amount: number
  member: Member
}

interface Picnic {
  id: string
  family_id: string
  name: string
  description: string | null
  location: string | null
  start_date: string
  end_date: string | null
  timezone: string
  status: string
  max_attendees: number | null
  requires_rsvp: boolean
  rsvp_deadline: string | null
  created_at: string
  family: {
    id: string
    name: string
    description: string | null
  }
  rsvps: Rsvp[]
  contributions: Contribution[]
}

interface PicnicDetailProps {
  picnic: Picnic
  userId: string
}

const STATUS_LABELS: Record<string, string> = {
  GOING: 'Going',
  NOT_GOING: 'Not Going',
  MAYBE: 'Maybe',
}

const STATUS_ICONS = {
  GOING: CheckCircle,
  NOT_GOING: XCircle,
  MAYBE: MinusCircle,
}

const STATUS_COLORS: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  GOING: 'default',
  NOT_GOING: 'destructive',
  MAYBE: 'secondary',
}

const PICNIC_STATUS_BADGES: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  DRAFT: 'outline',
  PUBLISHED: 'default',
  CANCELLED: 'destructive',
  COMPLETED: 'secondary',
}

export function PicnicDetail({ picnic }: PicnicDetailProps) {
  const router = useRouter()
  const [isRsvpOpen, setIsRsvpOpen] = useState(false)
  const [selectedMemberId, setSelectedMemberId] = useState<string>('')
  const [rsvpStatus, setRsvpStatus] = useState<'GOING' | 'NOT_GOING' | 'MAYBE'>('GOING')
  const [adultsCount, setAdultsCount] = useState(1)
  const [childrenCount, setChildrenCount] = useState(0)
  const [dietaryNotes, setDietaryNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Find user's family members for RSVP
  const userMembers = picnic.rsvps.map(r => r.member).filter((m, i, arr) => arr.findIndex(x => x.id === m.id) === i)

  // Get user's existing RSVPs for this picnic
  const getUserRsvp = (memberId: string) => {
    return picnic.rsvps.find(r => r.member_id === memberId)
  }

  const handleRsvpOpen = (memberId: string) => {
    const existingRsvp = getUserRsvp(memberId)
    setSelectedMemberId(memberId)
    if (existingRsvp) {
      setRsvpStatus(existingRsvp.status)
      setAdultsCount(existingRsvp.adults_count)
      setChildrenCount(existingRsvp.children_count)
      setDietaryNotes(existingRsvp.dietary_notes || '')
    } else {
      setRsvpStatus('GOING')
      setAdultsCount(1)
      setChildrenCount(0)
      setDietaryNotes('')
    }
    setIsRsvpOpen(true)
  }

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedMemberId) return
    setIsSubmitting(true)

    const { error } = await submitRsvpAction({
      picnic_id: picnic.id,
      member_id: selectedMemberId,
      status: rsvpStatus,
      adults_count: adultsCount,
      children_count: childrenCount,
      dietary_notes: dietaryNotes || undefined,
    })

    setIsSubmitting(false)

    if (error) {
      toast.error(error)
      return
    }

    toast.success('RSVP updated successfully')
    setIsRsvpOpen(false)
    window.location.reload()
  }

  const formatDate = (dateStr: string) => {
    try {
      return format(parseISO(dateStr), 'EEEE, MMMM d, yyyy \'at\' h:mm a')
    } catch {
      return dateStr
    }
  }

  const formatShortDate = (dateStr: string) => {
    try {
      return format(parseISO(dateStr), 'MMM d, yyyy')
    } catch {
      return dateStr
    }
  }

  const getStatusBadge = (status: string) => {
    return (
      <Badge variant={PICNIC_STATUS_BADGES[status] || 'default'} className="capitalize text-sm">
        {status.toLowerCase()}
      </Badge>
    )
  }

  const goingRsvps = picnic.rsvps.filter(r => r.status === 'GOING')
  const totalAttendees = goingRsvps.reduce((sum, r) => sum + r.adults_count + r.children_count, 0)
  const maybeRsvps = picnic.rsvps.filter(r => r.status === 'MAYBE')
  const notGoingRsvps = picnic.rsvps.filter(r => r.status === 'NOT_GOING')

  const isPast = new Date(picnic.start_date) < new Date()
  const canRsvp = picnic.status === 'PUBLISHED' && picnic.requires_rsvp && !isPast &&
    (!picnic.rsvp_deadline || new Date(picnic.rsvp_deadline) > new Date())

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Link href="/dashboard/picnics" className="text-sm text-muted-foreground hover:underline mb-2 inline-block">
            ← Back to Picnics
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-bold tracking-tight">{picnic.name}</h1>
            {getStatusBadge(picnic.status)}
          </div>
          <p className="text-muted-foreground mt-1">{picnic.family.name}</p>
        </div>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>
                <Link href={`/dashboard/picnics/${picnic.id}/edit`} className="flex items-center gap-2">
                  <Edit className="h-4 w-4" />
                  Edit Picnic
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem className="flex items-center gap-2">
                <Button variant="ghost" className="w-full justify-start gap-2" onClick={() => navigator.share?.({ title: picnic.name, text: picnic.description || '', url: window.location.href })}>
                  <Share2 className="h-4 w-4" />
                  Share
                </Button>
              </DropdownMenuItem>
              <DropdownMenuItem className="flex items-center gap-2">
                <Button variant="ghost" className="w-full justify-start gap-2">
                  <Download className="h-4 w-4" />
                  Export PDF
                </Button>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="flex items-center gap-2 text-destructive focus:text-destructive">
                <Trash2 className="h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column - Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Description */}
          {picnic.description && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Description</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap">{picnic.description}</p>
              </CardContent>
            </Card>
          )}

          {/* Details Grid */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Event Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-4">
                <Calendar className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm text-muted-foreground">Date & Time</p>
                  <p className="font-medium">{formatDate(picnic.start_date)}</p>
                  {picnic.end_date && (
                    <p className="text-sm text-muted-foreground">Ends: {formatDate(picnic.end_date)}</p>
                  )}
                  <p className="text-sm text-muted-foreground">Timezone: {picnic.timezone}</p>
                </div>
              </div>

              {picnic.location && (
                <div className="flex items-start gap-4">
                  <MapPin className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm text-muted-foreground">Location</p>
                    <p className="font-medium">{picnic.location}</p>
                  </div>
                </div>
              )}

              {picnic.requires_rsvp && (
                <div className="flex items-start gap-4">
                  <Clock className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm text-muted-foreground">RSVP Required</p>
                    <p className="font-medium">Yes</p>
                    {picnic.rsvp_deadline && (
                      <p className="text-sm text-amber-600">
                        Deadline: {formatDate(picnic.rsvp_deadline)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {picnic.max_attendees && (
                <div className="flex items-start gap-4">
                  <Users className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm text-muted-foreground">Max Attendees</p>
                    <p className="font-medium">{totalAttendees} / {picnic.max_attendees}</p>
                    <div className="w-full h-2 bg-secondary rounded-full mt-1 overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${Math.min(100, (totalAttendees / picnic.max_attendees) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* RSVP Section */}
          {canRsvp && userMembers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  RSVP
                </CardTitle>
                <CardDescription>
                  Let us know if you&apos;re attending
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {userMembers.map((member) => {
                    const existingRsvp = getUserRsvp(member.id)
                    const Icon = existingRsvp ? STATUS_ICONS[existingRsvp.status] : null
                    return (
                      <div key={member.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex items-center gap-3">
                          {member.avatar_url ? (
                            <img src={member.avatar_url} alt={member.full_name} className="h-10 w-10 rounded-full" />
                          ) : (
                            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <span className="text-primary font-medium">
                                {member.full_name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                          <div>
                            <p className="font-medium">{member.full_name}</p>
                            <p className="text-sm text-muted-foreground">{member.email}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {existingRsvp && Icon && (
                            <Badge variant={STATUS_COLORS[existingRsvp.status]} className="gap-1">
                              <Icon className="h-3 w-3" />
                              {STATUS_LABELS[existingRsvp.status]}
                            </Badge>
                          )}
                          <Button
                            variant={existingRsvp ? 'outline' : 'default'}
                            size="sm"
                            onClick={() => handleRsvpOpen(member.id)}
                          >
                            {existingRsvp ? 'Update' : 'RSVP'}
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* RSVP Lists */}
          {(goingRsvps.length > 0 || maybeRsvps.length > 0 || notGoingRsvps.length > 0) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Attendees ({totalAttendees})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {goingRsvps.length > 0 && (
                    <div>
                      <h4 className="font-medium text-green-600 mb-3 flex items-center gap-2">
                        <CheckCircle className="h-4 w-4" />
                        Going ({goingRsvps.reduce((sum, r) => sum + r.adults_count + r.children_count, 0)})
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {goingRsvps.map((rsvp) => (
                          <Badge key={rsvp.id} variant="default" className="gap-1">
                            {rsvp.member.full_name}
                            {(rsvp.adults_count > 1 || rsvp.children_count > 0) && (
                              <span className="text-xs">
                                ({rsvp.adults_count}A {rsvp.children_count > 0 ? `+ ${rsvp.children_count}C` : ''})
                              </span>
                            )}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {maybeRsvps.length > 0 && (
                    <div>
                      <h4 className="font-medium text-amber-600 mb-3 flex items-center gap-2">
                        <MinusCircle className="h-4 w-4" />
                        Maybe ({maybeRsvps.reduce((sum, r) => sum + r.adults_count + r.children_count, 0)})
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {maybeRsvps.map((rsvp) => (
                          <Badge key={rsvp.id} variant="secondary" className="gap-1">
                            {rsvp.member.full_name}
                            {(rsvp.adults_count > 1 || rsvp.children_count > 0) && (
                              <span className="text-xs">
                                ({rsvp.adults_count}A {rsvp.children_count > 0 ? `+ ${rsvp.children_count}C` : ''})
                              </span>
                            )}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {notGoingRsvps.length > 0 && (
                    <div>
                      <h4 className="font-medium text-red-600 mb-3 flex items-center gap-2">
                        <XCircle className="h-4 w-4" />
                        Not Going ({notGoingRsvps.length})
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {notGoingRsvps.map((rsvp) => (
                          <Badge key={rsvp.id} variant="destructive" className="gap-1">
                            {rsvp.member.full_name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Contributions */}
          {picnic.contributions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Contributions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {picnic.contributions.map((contribution) => (
                    <div key={contribution.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        {contribution.member.avatar_url ? (
                          <img src={contribution.member.avatar_url} alt={contribution.member.full_name} className="h-8 w-8 rounded-full" />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="text-primary font-medium text-sm">
                              {contribution.member.full_name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                        )}
                        <span>{contribution.member.full_name}</span>
                      </div>
                      <span className="font-medium text-green-600">
                        ₹{(contribution.amount / 100).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between p-3 border-t font-semibold">
                    <span>Total</span>
                    <span className="text-green-600">
                      ₹{(picnic.contributions.reduce((sum, c) => sum + c.amount, 0) / 100).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column - Actions/Summary */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button className="w-full justify-start gap-2" variant="outline" onClick={() => router.push(`/dashboard/picnics/${picnic.id}/registrations`)}>
                <Users className="h-4 w-4" />
                View Registrations
              </Button>
              <Button className="w-full justify-start gap-2" variant="outline" onClick={() => router.push(`/dashboard/picnics/${picnic.id}/attendance`)}>
                <Calendar className="h-4 w-4" />
                Manage Attendance
              </Button>
              <Button className="w-full justify-start gap-2" variant="outline">
                <Share2 className="h-4 w-4" />
                Share on WhatsApp
              </Button>
              <Button className="w-full justify-start gap-2" variant="outline">
                <Download className="h-4 w-4" />
                Download PDF Report
              </Button>
              <Button className="w-full justify-start gap-2" variant="outline" onClick={() => router.push(`/dashboard/picnics/${picnic.id}/edit`)}>
                  <Edit className="h-4 w-4" />
                  Edit Picnic
                </Button>
              {picnic.status === 'PUBLISHED' && (
                <Button className="w-full justify-start gap-2" variant="outline">
                  <AlertCircle className="h-4 w-4" />
                  Cancel Picnic
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Summary Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total RSVPs</span>
                  <span className="font-medium">{picnic.rsvps.length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Going</span>
                  <span className="font-medium text-green-600">{totalAttendees}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Maybe</span>
                  <span className="font-medium text-amber-600">
                    {maybeRsvps.reduce((sum, r) => sum + r.adults_count + r.children_count, 0)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Not Going</span>
                  <span className="font-medium text-red-600">{notGoingRsvps.length}</span>
                </div>
                {picnic.max_attendees && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Capacity</span>
                    <span className="font-medium">{totalAttendees} / {picnic.max_attendees}</span>
                  </div>
                )}
              </div>
              <div className="pt-4 border-t space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span>{formatShortDate(picnic.created_at)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status</span>
                  <span>{getStatusBadge(picnic.status)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* RSVP Dialog */}
      <Dialog open={isRsvpOpen} onOpenChange={setIsRsvpOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>RSVP for {picnic.name}</DialogTitle>
            <DialogDescription>
              Select your attendance status for this picnic
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRsvpSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label>Your Response</Label>
                <RadioGroup value={rsvpStatus} onValueChange={setRsvpStatus}>
                  <div className="flex items-center space-x-4">
                    <RadioGroupItem value="GOING" className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span>Going</span>
                    </RadioGroupItem>
                    <RadioGroupItem value="MAYBE" className="flex items-center gap-2">
                      <MinusCircle className="h-4 w-4 text-amber-600" />
                      <span>Maybe</span>
                    </RadioGroupItem>
                    <RadioGroupItem value="NOT_GOING" className="flex items-center gap-2">
                      <XCircle className="h-4 w-4 text-red-600" />
                      <span>Not Going</span>
                    </RadioGroupItem>
                  </div>
                </RadioGroup>
              </div>

              {rsvpStatus === 'GOING' && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="adults">Adults</Label>
                    <Select value={adultsCount.toString()} onValueChange={(v: string | null) => v && setAdultsCount(parseInt(v))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[...Array(10)].map((_, i) => (
                          <SelectItem key={i + 1} value={String(i + 1)}>{i + 1}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="children">Children</Label>
                    <Select value={childrenCount.toString()} onValueChange={(v: string | null) => v && setChildrenCount(parseInt(v))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[...Array(6)].map((_, i) => (
                          <SelectItem key={i} value={String(i)}>{i}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              <div className="grid gap-2">
                <Label htmlFor="dietary_notes">Dietary Notes (optional)</Label>
                <Textarea
                  id="dietary_notes"
                  value={dietaryNotes}
                  onChange={(e) => setDietaryNotes(e.target.value)}
                  placeholder="Any allergies or dietary restrictions?"
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setIsRsvpOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} className="gap-2">
                {isSubmitting ? 'Saving...' : 'Save RSVP'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}