'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Plus, Calendar, MapPin, Users, MoreHorizontal, Edit, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createPicnicAction } from '@/modules/picnics/actions'
import { getFamiliesForUser } from '@/modules/families/actions'
import { toast } from 'sonner'
import { format, parseISO } from 'date-fns'

interface Family {
  id: string
  name: string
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
  family?: Family
  _count?: {
    rsvps: number
  }
}

interface PicnicsListProps {
  picnics: Picnic[]
}

export function PicnicsList({ picnics }: PicnicsListProps) {
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [families, setFamilies] = useState<Family[]>([])
  const [selectedFamily, setSelectedFamily] = useState<string>('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [maxAttendees, setMaxAttendees] = useState('')
  const [requiresRsvp, setRequiresRsvp] = useState(true)
  const [rsvpDeadline, setRsvpDeadline] = useState('')
  const [isPublic, setIsPublic] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Load families on mount
  const loadFamilies = async () => {
    const result = await getFamiliesForUser()
    if (!result.error && result.families) {
      setFamilies(result.families.map(f => ({ id: f.id, name: f.name })))
      if (result.families.length > 0) {
        setSelectedFamily(result.families[0].id)
      }
    }
  }

  // Call loadFamilies when dialog opens
  const handleCreateOpen = () => {
    loadFamilies()
    setIsCreateOpen(true)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFamily) {
      toast.error('Please select a family')
      return
    }
    setIsSubmitting(true)
    const { error } = await createPicnicAction({
      family_id: selectedFamily,
      name,
      description: description || undefined,
      location: location || undefined,
      start_date: startDate,
      end_date: endDate || undefined,
      timezone,
      max_attendees: maxAttendees ? parseInt(maxAttendees) : undefined,
      is_public: isPublic,
      requires_rsvp: requiresRsvp,
      rsvp_deadline: rsvpDeadline || undefined,
    })
    setIsSubmitting(false)
    if (error) {
      toast.error(error)
      return
    }
    toast.success('Picnic created successfully')
    setIsCreateOpen(false)
    resetForm()
    window.location.reload()
  }

  const resetForm = () => {
    setName('')
    setDescription('')
    setLocation('')
    setStartDate('')
    setEndDate('')
    setTimezone('Asia/Kolkata')
    setMaxAttendees('')
    setRequiresRsvp(true)
    setRsvpDeadline('')
    setIsPublic(false)
  }

  const formatDate = (dateStr: string) => {
    try {
      return format(parseISO(dateStr), 'MMM d, yyyy h:mm a')
    } catch {
      return dateStr
    }
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      DRAFT: 'outline',
      PUBLISHED: 'default',
      CANCELLED: 'destructive',
      COMPLETED: 'secondary',
    }
    return <Badge variant={variants[status] || 'default'} className="capitalize">{status.toLowerCase()}</Badge>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Picnics</h1>
          <p className="text-muted-foreground">Manage your family picnic events</p>
        </div>
        <Button onClick={handleCreateOpen} className="gap-2">
          <Plus className="h-4 w-4" />
          Create Picnic
        </Button>
      </div>

      {picnics.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No picnics yet</h3>
            <p className="text-muted-foreground mb-4">Create your first picnic to start planning.</p>
            <Button onClick={handleCreateOpen} className="gap-2">
              <Plus className="h-4 w-4" />
              Create Picnic
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {picnics.map((picnic) => (
            <Card key={picnic.id} className="transition-shadow hover:shadow-md">
              <CardContent className="pt-6">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <h3 className="text-lg font-semibold truncate">{picnic.name}</h3>
                      {getStatusBadge(picnic.status)}
                      {picnic.family && (
                        <Badge variant="secondary">{picnic.family.name}</Badge>
                      )}
                    </div>
                    {picnic.description && (
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{picnic.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        {formatDate(picnic.start_date)}
                        {picnic.end_date && (
                          <> – {formatDate(picnic.end_date)}</>
                        )}
                      </span>
                      {picnic.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-4 w-4" />
                          {picnic.location}
                        </span>
                      )}
                      {picnic.max_attendees && (
                        <span className="flex items-center gap-1">
                          <Users className="h-4 w-4" />
                          Max: {picnic.max_attendees}
                        </span>
                      )}
                      {picnic.requires_rsvp && picnic.rsvp_deadline && (
                        <span className="flex items-center gap-1 text-amber-600">
                          RSVP by: {formatDate(picnic.rsvp_deadline)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 sm:ml-4">
                    <Link
                      href={`/dashboard/picnics/${picnic.id}`}
                      className="btn-primary"
                    >
                      View Details
                    </Link>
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
                            Edit
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="flex items-center gap-2 text-destructive focus:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Picnic Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Picnic</DialogTitle>
            <DialogDescription>
              Fill in the details below to create a new picnic event.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="family">Family *</Label>
                <Select value={selectedFamily} onValueChange={(v) => v && setSelectedFamily(v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a family" />
                  </SelectTrigger>
                  <SelectContent>
                    {families.map((family) => (
                      <SelectItem key={family.id} value={family.id}>
                        {family.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="name">Picnic Name *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Annual Winter Picnic 2025"
                  required
                  disabled={isSubmitting}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add details about the picnic..."
                  rows={3}
                  disabled={isSubmitting}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Central Park, New York"
                  disabled={isSubmitting}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="start_date">Start Date & Time *</Label>
                  <Input
                    id="start_date"
                    type="datetime-local"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                    disabled={isSubmitting}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="end_date">End Date & Time</Label>
                  <Input
                    id="end_date"
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <Select value={timezone} onValueChange={(v) => v && setTimezone(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Asia/Kolkata">Asia/Kolkata (IST)</SelectItem>
                      <SelectItem value="UTC">UTC</SelectItem>
                      <SelectItem value="America/New_York">America/New_York (EST)</SelectItem>
                      <SelectItem value="America/Los_Angeles">America/Los_Angeles (PST)</SelectItem>
                      <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="max_attendees">Max Attendees (optional)</Label>
                  <Input
                    id="max_attendees"
                    type="number"
                    min="1"
                    value={maxAttendees}
                    onChange={(e) => setMaxAttendees(e.target.value)}
                    placeholder="e.g., 50"
                    disabled={isSubmitting}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="rsvp_deadline">RSVP Deadline</Label>
                  <Input
                    id="rsvp_deadline"
                    type="datetime-local"
                    value={rsvpDeadline}
                    onChange={(e) => setRsvpDeadline(e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="requires_rsvp"
                      checked={requiresRsvp}
                      onChange={(e) => setRequiresRsvp(e.target.checked)}
                      disabled={isSubmitting}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <Label htmlFor="requires_rsvp" className="mb-0 cursor-pointer">
                      Requires RSVP
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="is_public"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      disabled={isSubmitting}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <Label htmlFor="is_public" className="mb-0 cursor-pointer">
                      Public
                    </Label>
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || !name.trim() || !selectedFamily || !startDate} className="gap-2">
                <Plus className="h-4 w-4" />
                {isSubmitting ? 'Creating...' : 'Create Picnic'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}