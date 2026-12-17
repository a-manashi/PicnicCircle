'use client'

import { useState, useEffect } from 'react'
import { Plus, MapPin, Users, Edit, Trash2, Check, X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  createVenue,
  getVenues,
  addVenueToPicnic,
  removeVenueFromPicnic,
  getPicnicVenues,
  updateVenue,
} from '@/modules/picnics/actions'

interface Venue {
  id: string
  name: string
  address: string
  lat: number | null
  lng: number | null
  capacity: number | null
  amenities: string[] | null
  contact_name: string | null
  contact_phone: string | null
  contact_email: string | null
  pricing_info: Record<string, unknown> | null
  is_active: boolean
  created_by: string
  created_at: string
  updated_at: string
}

interface PicnicVenue {
  id: string
  picnic_id: string
  venue_id: string
  is_primary: boolean
  selected_at: string | null
  created_at: string
  venue: Venue
}

interface VenueManagementProps {
  picnicId: string
  userRole: 'FAMILY_ADMIN' | 'PICNIC_ADMIN' | 'MEMBER'
  isAdmin: boolean
}

export function VenueManagement({ picnicId, userRole, isAdmin }: VenueManagementProps) {
  const [venues, setVenues] = useState<Venue[]>([])
  const [picnicVenues, setPicnicVenues] = useState<PicnicVenue[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [isAssigning, setIsAssigning] = useState<string | null>(null)
  const [isRemoving, setIsRemoving] = useState<string | null>(null)
  const [isUpdating, setIsUpdating] = useState<string | null>(null)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingVenue, setEditingVenue] = useState<Venue | null>(null)

  // Form state
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [capacity, setCapacity] = useState('')
  const [amenities, setAmenities] = useState<string[]>([])
  const [amenityInput, setAmenityInput] = useState('')
  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactEmail, setContactEmail] = useState('')

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [venuesResult, picnicVenuesResult] = await Promise.all([
        getVenues({ is_active: true }),
        getPicnicVenues(picnicId),
      ])

      if (!venuesResult.error) {
        setVenues(venuesResult.data || [])
      }
      if (!picnicVenuesResult.error) {
        setPicnicVenues(picnicVenuesResult.data || [])
      }
    } catch (error) {
      toast.error('Failed to load venues')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [picnicId])

  const handleCreateVenue = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !address.trim()) {
      toast.error('Name and address are required')
      return
    }

    setIsCreating(true)
    try {
      const result = await createVenue({
        name,
        address,
        capacity: capacity ? parseInt(capacity) : undefined,
        amenities: amenities.length > 0 ? amenities : undefined,
        contact_name: contactName || undefined,
        contact_phone: contactPhone || undefined,
        contact_email: contactEmail || undefined,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Venue created successfully')
      setIsCreateDialogOpen(false)
      resetForm()
      loadData()
    } catch (error) {
      toast.error('Failed to create venue')
    } finally {
      setIsCreating(false)
    }
  }

  const handleAssignVenue = async (venueId: string) => {
    setIsAssigning(venueId)
    try {
      const result = await addVenueToPicnic({
        picnic_id: picnicId,
        venue_id: venueId,
        is_primary: picnicVenues.length === 0, // First venue becomes primary
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Venue assigned to picnic')
      loadData()
    } catch (error) {
      toast.error('Failed to assign venue')
    } finally {
      setIsAssigning(null)
    }
  }

  const handleRemoveVenue = async (venueId: string) => {
    if (!confirm('Remove this venue from the picnic?')) return

    setIsRemoving(venueId)
    try {
      const result = await removeVenueFromPicnic(picnicId, venueId)

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Venue removed from picnic')
      loadData()
    } catch (error) {
      toast.error('Failed to remove venue')
    } finally {
      setIsRemoving(null)
    }
  }

  const handleUpdateVenue = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingVenue) return

    setIsUpdating(editingVenue.id)
    try {
      const result = await updateVenue(editingVenue.id, {
        name,
        address,
        capacity: capacity ? parseInt(capacity) : undefined,
        amenities: amenities.length > 0 ? amenities : undefined,
        contact_name: contactName || undefined,
        contact_phone: contactPhone || undefined,
        contact_email: contactEmail || undefined,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success('Venue updated successfully')
      setIsEditDialogOpen(false)
      resetForm()
      loadData()
    } catch (error) {
      toast.error('Failed to update venue')
    } finally {
      setIsUpdating(null)
    }
  }

  const openEditDialog = (venue: Venue) => {
    setEditingVenue(venue)
    setName(venue.name)
    setAddress(venue.address)
    setCapacity(venue.capacity?.toString() || '')
    setAmenities(venue.amenities || [])
    setContactName(venue.contact_name || '')
    setContactPhone(venue.contact_phone || '')
    setContactEmail(venue.contact_email || '')
    setIsEditDialogOpen(true)
  }

  const resetForm = () => {
    setName('')
    setAddress('')
    setCapacity('')
    setAmenities([])
    setAmenityInput('')
    setContactName('')
    setContactPhone('')
    setContactEmail('')
    setEditingVenue(null)
  }

  const addAmenity = (e: React.FormEvent) => {
    e.preventDefault()
    if (amenityInput.trim() && !amenities.includes(amenityInput.trim())) {
      setAmenities([...amenities, amenityInput.trim()])
      setAmenityInput('')
    }
  }

  const removeAmenity = (amenity: string) => {
    setAmenities(amenities.filter(a => a !== amenity))
  }

  const isVenueAssigned = (venueId: string) => {
    return picnicVenues.some(pv => pv.venue_id === venueId)
  }

  const isPrimaryVenue = (venueId: string) => {
    const pv = picnicVenues.find(pv => pv.venue_id === venueId)
    return pv?.is_primary ?? false
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
          <p className="mt-2 text-muted-foreground">Loading venues...</p>
        </CardContent>
      </Card>
    )
  }

  const availableVenues = venues.filter(v => !isVenueAssigned(v.id))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Venue Management</h2>
          <p className="text-muted-foreground">Manage venues for this picnic</p>
        </div>
        {isAdmin && (
          <Button onClick={() => { resetForm(); setIsCreateDialogOpen(true); }} className="gap-2">
            <Plus className="h-4 w-4" />
            Create Venue
          </Button>
        )}
      </div>

      <Tabs defaultValue="assigned" className="space-y-4">
        <TabsList>
          <TabsTrigger value="assigned">
            Assigned Venues ({picnicVenues.length})
          </TabsTrigger>
          <TabsTrigger value="available" disabled={!isAdmin || availableVenues.length === 0}>
            Available Venues ({availableVenues.length})
          </TabsTrigger>
        </TabsList>

        {/* Assigned Venues Tab */}
        <TabsContent value="assigned">
          {picnicVenues.length === 0 ? (
            <Card className="text-center py-12">
              <CardContent>
                <MapPin className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No venues assigned</h3>
                <p className="text-muted-foreground mb-4">
                  Assign a venue to this picnic from the available venues tab.
                </p>
                {isAdmin && availableVenues.length > 0 && (
                  <Button onClick={() => {}} className="gap-2" disabled>
                    <Plus className="h-4 w-4" />
                    Browse Available Venues
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {picnicVenues.map((pv) => (
                <Card key={pv.id} className="transition-shadow hover:shadow-md">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold truncate">{pv.venue.name}</h3>
                          {pv.is_primary && (
                            <Badge variant="default" className="gap-1">
                              <Check className="h-3 w-3" />
                              Primary
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {pv.venue.address}
                        </p>
                        {pv.venue.capacity && (
                          <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            Capacity: {pv.venue.capacity}
                          </p>
                        )}
                        {pv.venue.amenities && pv.venue.amenities.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {pv.venue.amenities.slice(0, 4).map((amenity) => (
                              <Badge key={amenity} variant="outline" className="text-xs">
                                {amenity}
                              </Badge>
                            ))}
                            {pv.venue.amenities.length > 4 && (
                              <Badge variant="outline" className="text-xs">
                                +{pv.venue.amenities.length - 4} more
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRemoveVenue(pv.venue_id)}
                            disabled={isRemoving === pv.venue_id}
                            className="h-8 w-8"
                          >
                            {isRemoving === pv.venue_id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Available Venues Tab */}
        <TabsContent value="available">
          {availableVenues.length === 0 ? (
            <Card className="text-center py-12">
              <CardContent>
                <MapPin className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No available venues</h3>
                <p className="text-muted-foreground mb-4">
                  All venues are already assigned to this picnic.
                </p>
                {isAdmin && (
                  <Button onClick={() => { resetForm(); setIsCreateDialogOpen(true); }} className="gap-2">
                    <Plus className="h-4 w-4" />
                    Create New Venue
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {availableVenues.map((venue) => (
                <Card key={venue.id} className="transition-shadow hover:shadow-md">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold truncate">{venue.name}</h3>
                        <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {venue.address}
                        </p>
                        {venue.capacity && (
                          <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            Capacity: {venue.capacity}
                          </p>
                        )}
                        {venue.amenities && venue.amenities.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {venue.amenities.slice(0, 4).map((amenity) => (
                              <Badge key={amenity} variant="outline" className="text-xs">
                                {amenity}
                              </Badge>
                            ))}
                            {venue.amenities.length > 4 && (
                              <Badge variant="outline" className="text-xs">
                                +{venue.amenities.length - 4} more
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditDialog(venue)}
                            disabled={isUpdating === venue.id}
                            className="h-8 w-8"
                          >
                            {isUpdating === venue.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Edit className="h-4 w-4" />
                            )}
                          </Button>
                        )}
                        {isAdmin && (
                          <Button
                            onClick={() => handleAssignVenue(venue.id)}
                            disabled={isAssigning === venue.id}
                            className="gap-1"
                            size="sm"
                          >
                            {isAssigning === venue.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Plus className="h-4 w-4" />
                            )}
                            Assign
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Create/Edit Venue Dialog */}
      <Dialog open={isCreateDialogOpen || isEditDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsCreateDialogOpen(false)
          setIsEditDialogOpen(false)
          resetForm()
        }
      }}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEditDialogOpen ? 'Edit Venue' : 'Create Venue'}</DialogTitle>
            <DialogDescription>
              {isEditDialogOpen
                ? 'Update the venue details below.'
                : 'Fill in the details below to create a new venue.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={isEditDialogOpen ? handleUpdateVenue : handleCreateVenue}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Venue Name *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Central Park Pavilion"
                  required
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="address">Address *</Label>
                <Textarea
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Full address including city, state"
                  rows={3}
                  required
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="capacity">Capacity (optional)</Label>
                <Input
                  id="capacity"
                  type="number"
                  min="1"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  placeholder="e.g., 100"
                  disabled={!!(isCreating || isUpdating)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="amenities">Amenities</Label>
                <div className="flex flex-wrap gap-2">
                  {amenities.map((amenity) => (
                    <Badge key={amenity} variant="secondary" className="gap-1">
                      {amenity}
                      <X className="h-3 w-3 cursor-pointer" onClick={() => removeAmenity(amenity)} />
                    </Badge>
                  ))}
                </div>
                <form onSubmit={addAmenity} className="flex gap-2">
                  <Input
                    value={amenityInput}
                    onChange={(e) => setAmenityInput(e.target.value)}
                    placeholder="Add amenity (e.g., Parking, Restrooms, Kitchen)"
                    disabled={!!(isCreating || isUpdating)}
                  />
                  <Button type="submit" size="sm" disabled={!!(isCreating || isUpdating) || !amenityInput.trim()}>
                    Add
                  </Button>
                </form>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="contact_name">Contact Name</Label>
                  <Input
                    id="contact_name"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Venue contact person"
                    disabled={!!(isCreating || isUpdating)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="contact_phone">Contact Phone</Label>
                  <Input
                    id="contact_phone"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+1 (555) 123-4567"
                    disabled={!!(isCreating || isUpdating)}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="contact_email">Contact Email</Label>
                <Input
                  id="contact_email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="venue@example.com"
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
              <Button type="submit" disabled={!!(isCreating || isUpdating) || !name.trim() || !address.trim()} className="gap-2">
                {isCreating || isUpdating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isEditDialogOpen ? 'Updating...' : 'Creating...'}
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    {isEditDialogOpen ? 'Update Venue' : 'Create Venue'}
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