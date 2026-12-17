'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2 } from 'lucide-react'
import type { PicnicStatus } from '@/modules/picnics/validations'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { updatePicnicAction, deletePicnicAction } from '@/modules/picnics/actions'
import { toast } from 'sonner'
import { format, parseISO } from 'date-fns'

interface Picnic {
  id: string
  family_id: string
  name: string
  description: string | null
  location: string | null
  start_date: string
  end_date: string | null
  timezone: string
  status: PicnicStatus
  max_attendees: number | null
  requires_rsvp: boolean
  rsvp_deadline: string | null
  created_at: string
  family: {
    id: string
    name: string
    description: string | null
  }
}

interface PicnicEditFormProps {
  picnic: Picnic
}

export function PicnicEditForm({ picnic }: PicnicEditFormProps) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const [name, setName] = useState(picnic.name)
  const [description, setDescription] = useState(picnic.description || '')
  const [location, setLocation] = useState(picnic.location || '')
  const [startDate, setStartDate] = useState(format(parseISO(picnic.start_date), "yyyy-MM-dd'T'HH:mm"))
  const [endDate, setEndDate] = useState(picnic.end_date ? format(parseISO(picnic.end_date), "yyyy-MM-dd'T'HH:mm") : '')
  const [timezone, setTimezone] = useState(picnic.timezone)
  const [maxAttendees, setMaxAttendees] = useState(picnic.max_attendees?.toString() || '')
  const [status, setStatus] = useState<PicnicStatus>(picnic.status)
  const [requiresRsvp, setRequiresRsvp] = useState(picnic.requires_rsvp)
  const [rsvpDeadline, setRsvpDeadline] = useState(picnic.rsvp_deadline ? format(parseISO(picnic.rsvp_deadline), "yyyy-MM-dd'T'HH:mm") : '')
  const [isPublic, setIsPublic] = useState(false) // This would come from the picnic if we had it

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    const { error } = await updatePicnicAction(picnic.id, {
      name: name || undefined,
      description: description || undefined,
      location: location || undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
      timezone,
      max_attendees: maxAttendees ? parseInt(maxAttendees) : undefined,
      requires_rsvp: requiresRsvp,
      rsvp_deadline: rsvpDeadline || undefined,
      status,
    })

    setIsSubmitting(false)

    if (error) {
      toast.error(error)
      return
    }

    toast.success('Picnic updated successfully')
    router.push(`/dashboard/picnics/${picnic.id}`)
    router.refresh()
  }

  const handleDelete = async () => {
    setIsDeleting(true)
    const { error } = await deletePicnicAction(picnic.id)
    setIsDeleting(false)

    if (error) {
      toast.error(error)
      return
    }

    toast.success('Picnic deleted successfully')
    router.push('/dashboard/picnics')
    router.refresh()
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Edit Picnic</h1>
        <p className="text-muted-foreground">Update the details for {picnic.name}</p>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
            <CardDescription>Required fields are marked with *</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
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
                rows={4}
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

            <div className="grid gap-2">
              <Label htmlFor="status">Status</Label>
              <Select value={status} onValueChange={(v) => v && setStatus(v as PicnicStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="PUBLISHED">Published</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>RSVP Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="requires_rsvp" className="mb-0 block">Requires RSVP</Label>
                <p className="text-sm text-muted-foreground">Guests must RSVP to attend</p>
              </div>
              <Switch
                id="requires_rsvp"
                checked={requiresRsvp}
                onCheckedChange={setRequiresRsvp}
                disabled={isSubmitting}
              />
            </div>

            {requiresRsvp && (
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
            )}

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="is_public" className="mb-0 block">Public Picnic</Label>
                <p className="text-sm text-muted-foreground">Visible to all family members</p>
              </div>
              <Switch
                id="is_public"
                checked={isPublic}
                onCheckedChange={setIsPublic}
                disabled={isSubmitting}
              />
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button type="button" variant="ghost" onClick={() => router.push(`/dashboard/picnics/${picnic.id}`)}>
              ← Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={() => setShowDeleteConfirm(true)} disabled={isDeleting}>
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Picnic
            </Button>
          </div>
          <Button type="submit" disabled={isSubmitting} className="gap-2">
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </Button>
        </div>
      </form>

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <CardTitle>Delete Picnic</CardTitle>
              <CardDescription>This action cannot be undone. All RSVPs and related data will be permanently deleted.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>Are you sure you want to delete <strong>{picnic.name}</strong>?</p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowDeleteConfirm(false)} disabled={isDeleting}>
                  Cancel
                </Button>
                <Button variant="destructive" onClick={handleDelete} disabled={isDeleting} className="gap-2">
                  {isDeleting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    'Delete Picnic'
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}

