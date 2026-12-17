'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { createPicnicAction } from '@/modules/picnics/actions'
import { toast } from 'sonner'

interface Family {
  id: string
  name: string
}

interface PicnicCreateFormProps {
  families: Family[]
}

export function PicnicCreateForm({ families }: PicnicCreateFormProps) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [selectedFamily, setSelectedFamily] = useState<string>('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [maxAttendees, setMaxAttendees] = useState('')
  const [status, setStatus] = useState<string>('DRAFT')
  const [requiresRsvp, setRequiresRsvp] = useState(true)
  const [rsvpDeadline, setRsvpDeadline] = useState('')
  const [isPublic, setIsPublic] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFamily) {
      toast.error('Please select a family')
      return
    }
    setIsSubmitting(true)

    const { data, error } = await createPicnicAction({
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
    router.push(`/dashboard/picnics/${data?.id}`)
    router.refresh()
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <Button variant="ghost" size="sm" className="gap-1" onClick={() => router.push('/dashboard/picnics')}>
          <ArrowLeft className="h-4 w-4" />
          Back to Picnics
        </Button>
        <h1 className="text-3xl font-bold tracking-tight mt-2">Create Picnic</h1>
        <p className="text-muted-foreground">Plan a new picnic for your family</p>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
            <CardDescription>Required fields are marked with *</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-2">
              <Label htmlFor="family">Family *</Label>
              <Select value={selectedFamily} onValueChange={(value: string | null) => value && setSelectedFamily(value)}>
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
              {families.length === 0 && (
                <p className="text-sm text-muted-foreground">You don&apos;t belong to any families yet. <a href="/dashboard/families/new" className="underline">Create one first</a>.</p>
              )}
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
                <Select value={timezone} onValueChange={(value: string | null) => value && setTimezone(value)}>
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
              <Select value={status} onValueChange={(value: string | null) => value && setStatus(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="PUBLISHED">Published</SelectItem>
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
          <Button type="button" variant="ghost" onClick={() => router.push('/dashboard/picnics')} disabled={isSubmitting}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting || !selectedFamily || !name.trim() || !startDate} className="gap-2">
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              'Create Picnic'
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}