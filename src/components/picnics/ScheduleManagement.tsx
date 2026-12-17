'use client'

import { useState, useEffect } from 'react'
import { Plus, Calendar, Clock, Edit, Trash2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'
import {
  createScheduleItem,
  getPicnicSchedule,
  updateScheduleItem,
  deleteScheduleItem,
} from '@/modules/picnics/actions'

interface ScheduleItem {
  id: string
  picnic_id: string
  title: string
  description: string | null
  start_time: string
  end_time: string | null
  location_detail: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

interface ScheduleManagementProps {
  picnicId: string
  userRole: 'FAMILY_ADMIN' | 'PICNIC_ADMIN' | 'MEMBER'
  isAdmin: boolean
}

export function ScheduleManagement({ picnicId, userRole, isAdmin }: ScheduleManagementProps) {
  const [schedule, setSchedule] = useState<ScheduleItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [isUpdating, setIsUpdating] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState<string | null>(null)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ScheduleItem | null>(null)

  // Form state
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [location, setLocation] = useState('')
  const [sortOrder, setSortOrder] = useState(0)

  const loadSchedule = async () => {
    setIsLoading(true)
    try {
      const result = await getPicnicSchedule(picnicId)
      if (!result.error) {
        // Sort by sort_order, then by start_time
        const sorted = (result.data || []).sort((a, b) => {
          if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
          return new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
        })
        setSchedule(sorted)
      }
    } catch (error) {
      toast.error('Failed to load schedule')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadSchedule()
  }, [picnicId])

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !startTime) {
      toast.error('Title and start time are required')
      return
    }

    // Default end time to 1 hour after start time if not provided
    const computedEndTime = endTime ? new Date(endTime).toISOString() : new Date(new Date(startTime).getTime() + 60 * 60 * 1000).toISOString()

    setIsCreating(true)
    try {
      const result = await createScheduleItem({
        picnic_id: picnicId,
        title,
        description: description || undefined,
        start_time: new Date(startTime).toISOString(),
        end_time: computedEndTime,
        location_detail: location || undefined,
        display_order: sortOrder,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Schedule item created')
      setIsCreateDialogOpen(false)
      resetForm()
      loadSchedule()
    } catch (error) {
      toast.error('Failed to create schedule item')
    } finally {
      setIsCreating(false)
    }
  }

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingItem) return

    setIsUpdating(editingItem.id)
    try {
      const result = await updateScheduleItem(editingItem.id, {
        title,
        description: description || undefined,
        start_time: new Date(startTime).toISOString(),
        end_time: endTime ? new Date(endTime).toISOString() : undefined,
        location_detail: location || undefined,
        display_order: sortOrder,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Schedule item updated')
      setIsEditDialogOpen(false)
      resetForm()
      loadSchedule()
    } catch (error) {
      toast.error('Failed to update schedule item')
    } finally {
      setIsUpdating(null)
    }
  }

  const handleDeleteItem = async (id: string) => {
    if (!confirm('Delete this schedule item?')) return

    setIsDeleting(id)
    try {
      const result = await deleteScheduleItem(id)
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success('Schedule item deleted')
      loadSchedule()
    } catch (error) {
      toast.error('Failed to delete schedule item')
    } finally {
      setIsDeleting(null)
    }
  }

  const openEditDialog = (item: ScheduleItem) => {
    setEditingItem(item)
    setTitle(item.title)
    setDescription(item.description || '')
    setStartTime(item.start_time.slice(0, 16)) // datetime-local format
    setEndTime(item.end_time ? item.end_time.slice(0, 16) : '')
    setLocation(item.location_detail || '')
    setSortOrder(item.sort_order)
    setIsEditDialogOpen(true)
  }

  const resetForm = () => {
    setTitle('')
    setDescription('')
    setStartTime('')
    setEndTime('')
    setLocation('')
    setSortOrder(schedule.length)
    setEditingItem(null)
  }

  const formatTime = (isoString: string) => {
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const formatDate = (isoString: string) => {
    return new Date(isoString).toLocaleDateString([], { month: 'short', day: 'numeric', weekday: 'short' })
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
          <p className="mt-2 text-muted-foreground">Loading schedule...</p>
        </CardContent>
      </Card>
    )
  }

  // Group schedule by date
  const groupedSchedule = schedule.reduce((acc, item) => {
    const date = formatDate(item.start_time)
    if (!acc[date]) acc[date] = []
    acc[date].push(item)
    return acc
  }, {} as Record<string, ScheduleItem[]>)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Schedule & Timeline</h2>
          <p className="text-muted-foreground">Manage the picnic schedule and activities</p>
        </div>
        {isAdmin && (
          <Button onClick={() => { resetForm(); setIsCreateDialogOpen(true); }} className="gap-2">
            <Plus className="h-4 w-4" />
            Add Schedule Item
          </Button>
        )}
      </div>

      {schedule.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No schedule items yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first schedule item to build the picnic timeline.
            </p>
            {isAdmin && (
              <Button onClick={() => { resetForm(); setIsCreateDialogOpen(true); }} className="gap-2">
                <Plus className="h-4 w-4" />
                Add Schedule Item
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedSchedule).map(([date, items]) => (
            <Card key={date}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{date}</CardTitle>
                  <Badge variant="outline">{items.length} item{items.length !== 1 ? 's' : ''}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-4 p-4 bg-background border rounded-lg transition-shadow hover:shadow-sm"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-medium">{item.title}</h4>
                            </div>
                            {item.description && (
                              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                            )}
                            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {formatTime(item.start_time)}
                                {item.end_time && (
                                  <> – {formatTime(item.end_time)}</>
                                )}
                              </span>
                              {item.location_detail && (
                                <span className="flex items-center gap-1">
                                  <Calendar className="h-3 w-3" />
                                  {item.location_detail}
                                </span>
                              )}
                            </div>
                          </div>
                          {isAdmin && (
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditDialog(item)}
                                disabled={isUpdating === item.id}
                                className="h-8 w-8"
                              >
                                {isUpdating === item.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Edit className="h-4 w-4" />
                                )}
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteItem(item.id)}
                                disabled={isDeleting === item.id}
                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                              >
                                {isDeleting === item.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={isCreateDialogOpen || isEditDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsCreateDialogOpen(false)
          setIsEditDialogOpen(false)
          resetForm()
        }
      }}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEditDialogOpen ? 'Edit Schedule Item' : 'Add Schedule Item'}</DialogTitle>
            <DialogDescription>
              {isEditDialogOpen
                ? 'Update the schedule item details below.'
                : 'Fill in the details below to add a new item to the schedule.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={isEditDialogOpen ? handleUpdateItem : handleCreateItem}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="title">Title *</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Welcome & Orientation"
                  required
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional description of the activity"
                  rows={3}
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="start_time">Start Time *</Label>
                  <Input
                    id="start_time"
                    type="datetime-local"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                    disabled={!!(isCreating || isUpdating)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="end_time">End Time</Label>
                  <Input
                    id="end_time"
                    type="datetime-local"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    disabled={!!(isCreating || isUpdating)}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Main Pavilion, Field Area"
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
              <div className="grid gap-2">
                  <Label htmlFor="sort_order">Sort Order</Label>
                  <Input
                    id="sort_order"
                    type="number"
                    min="0"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(parseInt(e.target.value) || 0)}
                    disabled={!!(isCreating || isUpdating)}
                  />
                </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => {
                setIsCreateDialogOpen(false)
                setIsEditDialogOpen(false)
                resetForm()
              }} disabled={!!(isCreating || isUpdating)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!!(isCreating || isUpdating) || !title.trim() || !startTime} className="gap-2">
                {isCreating || isUpdating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isEditDialogOpen ? 'Updating...' : 'Creating...'}
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    {isEditDialogOpen ? 'Update Item' : 'Add Schedule Item'}
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}