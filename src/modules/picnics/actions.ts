'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/modules/auth/actions'
import {
  createPicnicSchema,
  updatePicnicSchema,
  picnicFiltersSchema,
  rsvpSchema,
  createVenueSchema,
  updateVenueSchema,
  picnicVenueSchema,
  createScheduleItemSchema,
  updateScheduleItemSchema,
  createMenuItemSchema,
  updateMenuItemSchema,
  createBudgetCategorySchema,
  updateBudgetCategorySchema,
  updateBudgetSchema,
  createBudgetSchema,
  updateBudgetEntrySchema,
  createAdjustmentSchema,
  updateAdjustmentSchema,
  adjustmentTypeSchema,
} from './validations'
import { revalidatePath } from 'next/cache'

export async function getPicnics(filters: {
  family_id?: string
  status?: string
  upcoming?: boolean
  page?: number
  limit?: number
} = {}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedFilters = picnicFiltersSchema.parse(filters)
  const { family_id, status, upcoming, page = 1, limit = 20 } = validatedFilters

  let query = supabase
    .from('picnics')
    .select(`
      *,
      family:families(id, name),
      rsvps:picnic_rsvps(count)
    `, { count: 'exact' })
    .order('start_date', { ascending: true })

  if (family_id) {
    query = query.eq('family_id', family_id)
  }

  if (status) {
    query = query.eq('status', status)
  }

  if (upcoming) {
    const now = new Date().toISOString()
    query = query.gte('start_date', now).in('status', ['DRAFT', 'PUBLISHED'])
  }

  const from = (page - 1) * limit
  const to = from + limit - 1
  query = query.range(from, to)

  const { data, error, count } = await query

  if (error) {
    return { data: null, error: error.message }
  }

  return {
    data: {
      picnics: data || [],
      total: count || 0,
      page,
      limit,
      totalPages: Math.ceil((count || 0) / limit),
    },
    error: null,
  }
}

export async function getPicnicById(id: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const { data, error } = await supabase
    .from('picnics')
    .select(`
      *,
      family:families(id, name, description),
      rsvps:picnic_rsvps(
        *,
        member:family_members(id, full_name, email, avatar_url)
      ),
      contributions:picnic_contributions(
        *,
        member:family_members(id, full_name)
      )
    `)
    .eq('id', id)
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  return { data, error: null }
}

export const createPicnicAction = createPicnic

export async function createPicnic(input: {
  family_id: string
  name: string
  description?: string
  location?: string
  start_date: string
  end_date?: string
  timezone?: string
  max_attendees?: number
  is_public?: boolean
  requires_rsvp?: boolean
  rsvp_deadline?: string
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = createPicnicSchema.parse(input)

  // Check if user is a member of the family with appropriate role
  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', validatedInput.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { data: null, error: 'Insufficient permissions to create picnics' }
  }

  const { data, error } = await supabase
    .from('picnics')
    .insert({
      ...validatedInput,
      created_by: user.id,
    })
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/families/${validatedInput.family_id}/picnics`)
  revalidatePath(`/dashboard/picnics`)

  return { data, error: null }
}

export async function updatePicnic(id: string, input: {
  name?: string
  description?: string
  location?: string
  start_date?: string
  end_date?: string
  timezone?: string
  max_attendees?: number
  is_public?: boolean
  requires_rsvp?: boolean
  rsvp_deadline?: string
  status?: string
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = updatePicnicSchema.parse(input)

  // Get picnic to check permissions
  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  // Check permissions
  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { data: null, error: 'Insufficient permissions to update picnics' }
  }

  const { data, error } = await supabase
    .from('picnics')
    .update(validatedInput)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/families/${picnic.family_id}/picnics`)
  revalidatePath(`/dashboard/picnics`)
  revalidatePath(`/dashboard/picnics/${id}`)

  return { data, error: null }
}

export async function deletePicnic(id: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { error: 'Unauthorized' }
  }

  // Get picnic to check permissions
  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', id)
    .single()

  if (!picnic) {
    return { error: 'Picnic not found' }
  }

  // Check permissions - only FAMILY_ADMIN can delete
  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || membership.role !== 'FAMILY_ADMIN') {
    return { error: 'Only Family Admins can delete picnics' }
  }

  const { error } = await supabase
    .from('picnics')
    .delete()
    .eq('id', id)

  if (error) {
    return { error: error.message }
  }

  revalidatePath(`/dashboard/families/${picnic.family_id}/picnics`)
  revalidatePath(`/dashboard/picnics`)

  return { error: null }
}

export const submitRsvpAction = submitRsvp

export async function submitRsvp(input: {
  picnic_id: string
  member_id: string
  status: 'GOING' | 'NOT_GOING' | 'MAYBE'
  adults_count?: number
  children_count?: number
  dietary_notes?: string
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = rsvpSchema.parse(input)

  // Verify member belongs to user
  const { data: member } = await supabase
    .from('family_members')
    .select('id, user_id')
    .eq('id', validatedInput.member_id)
    .single()

  if (!member || member.user_id !== user.id) {
    return { data: null, error: 'Invalid member' }
  }

  // Check if picnic exists and RSVP is open
  const { data: picnic } = await supabase
    .from('picnics')
    .select('id, status, requires_rsvp, rsvp_deadline, max_attendees')
    .eq('id', validatedInput.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  if (picnic.status !== 'PUBLISHED') {
    return { data: null, error: 'Cannot RSVP to unpublished picnic' }
  }

  if (picnic.rsvp_deadline && new Date(picnic.rsvp_deadline) < new Date()) {
    return { data: null, error: 'RSVP deadline has passed' }
  }

  // Check max attendees if going
  if (validatedInput.status === 'GOING' && picnic.max_attendees) {
    const { count } = await supabase
      .from('picnic_rsvps')
      .select('*', { count: 'exact', head: true })
      .eq('picnic_id', validatedInput.picnic_id)
      .eq('status', 'GOING')

    const totalAttendees = (count || 0) + validatedInput.adults_count + validatedInput.children_count
    if (totalAttendees > picnic.max_attendees) {
      return { data: null, error: 'Picnic has reached maximum attendees' }
    }
  }

  const { data, error } = await supabase
    .from('picnic_rsvps')
    .upsert({
      picnic_id: validatedInput.picnic_id,
      member_id: validatedInput.member_id,
      status: validatedInput.status,
      adults_count: validatedInput.adults_count || 1,
      children_count: validatedInput.children_count || 0,
      dietary_notes: validatedInput.dietary_notes,
    }, {
      onConflict: 'picnic_id,member_id',
    })
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${validatedInput.picnic_id}`)

  return { data, error: null }
}

export const updatePicnicAction = updatePicnic
export const deletePicnicAction = deletePicnic

export async function getUserRsvps(picnicId: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const { data: memberships } = await supabase
    .from('family_members')
    .select('id')
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')

  if (!memberships || memberships.length === 0) {
    return { data: [], error: null }
  }

  const memberIds = memberships.map(m => m.id)

  const { data, error } = await supabase
    .from('picnic_rsvps')
    .select('*')
    .eq('picnic_id', picnicId)
    .in('member_id', memberIds)

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: data || [], error: null }
}

// --- Venue Actions ---

export async function createVenue(input: {
  name: string
  address: string
  lat?: number
  lng?: number
  capacity?: number
  amenities?: string[]
  contact_name?: string
  contact_phone?: string
  contact_email?: string
  pricing_info?: Record<string, unknown>
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = createVenueSchema.parse(input)

  const { data, error } = await supabase
    .from('venues')
    .insert({
      ...validatedInput,
      created_by: user.id,
    })
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  return { data, error: null }
}

export async function getVenues(filters: { is_active?: boolean } = {}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  let query = supabase
    .from('venues')
    .select('*')
    .order('created_at', { ascending: false })

  if (filters.is_active !== undefined) {
    query = query.eq('is_active', filters.is_active)
  }

  const { data, error } = await query

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: data || [], error: null }
}

export async function getVenueById(id: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const { data, error } = await supabase
    .from('venues')
    .select('*')
    .eq('id', id)
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  return { data, error: null }
}

export async function updateVenue(id: string, input: {
  name?: string
  address?: string
  lat?: number
  lng?: number
  capacity?: number
  amenities?: string[]
  contact_name?: string
  contact_phone?: string
  contact_email?: string
  pricing_info?: Record<string, unknown>
  is_active?: boolean
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = updateVenueSchema.parse(input)

  // Check ownership
  const { data: venue } = await supabase
    .from('venues')
    .select('created_by')
    .eq('id', id)
    .single()

  if (!venue) {
    return { data: null, error: 'Venue not found' }
  }

  const { data: userRoles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  const isSuperAdmin = userRoles?.some(r => r.role === 'SUPER_ADMIN') ?? false

  if (venue.created_by !== user.id && !isSuperAdmin) {
    return { data: null, error: 'Insufficient permissions to update venue' }
  }

  const { data, error } = await supabase
    .from('venues')
    .update(validatedInput)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  return { data, error: null }
}

export async function addVenueToPicnic(input: {
  picnic_id: string
  venue_id: string
  is_primary?: boolean
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = picnicVenueSchema.parse(input)

  // Check picnic permissions
  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', validatedInput.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { data: null, error: 'Insufficient permissions' }
  }

  // If this is primary, unset other primary venues for this picnic
  if (validatedInput.is_primary) {
    await supabase
      .from('picnic_venues')
      .update({ is_primary: false })
      .eq('picnic_id', validatedInput.picnic_id)
  }

  const { data, error } = await supabase
    .from('picnic_venues')
    .insert(validatedInput)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${validatedInput.picnic_id}`)

  return { data, error: null }
}

export async function removeVenueFromPicnic(picnicId: string, venueId: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { error: 'Unauthorized' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', picnicId)
    .single()

  if (!picnic) {
    return { error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { error: 'Insufficient permissions' }
  }

  const { error } = await supabase
    .from('picnic_venues')
    .delete()
    .eq('picnic_id', picnicId)
    .eq('venue_id', venueId)

  if (error) {
    return { error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${picnicId}`)

  return { error: null }
}

export async function getPicnicVenues(picnicId: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const { data, error } = await supabase
    .from('picnic_venues')
    .select(`
      *,
      venue:venues(*)
    `)
    .eq('picnic_id', picnicId)
    .order('is_primary', { ascending: false })

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: data || [], error: null }
}

// --- Schedule Actions ---

export async function createScheduleItem(input: {
  picnic_id: string
  title: string
  description?: string
  start_time: string
  end_time: string
  location_detail?: string
  responsible_user_id?: string
  display_order?: number
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = createScheduleItemSchema.parse(input)

  // Check picnic permissions
  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', validatedInput.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase
    .from('picnic_schedules')
    .insert(validatedInput)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${validatedInput.picnic_id}`)

  return { data, error: null }
}

export async function getPicnicSchedule(picnicId: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const { data, error } = await supabase
    .from('picnic_schedules')
    .select(`
      *,
      responsible_user:profiles!responsible_user_id(id, full_name, avatar_url)
    `)
    .eq('picnic_id', picnicId)
    .eq('is_active', true)
    .order('display_order', { ascending: true })
    .order('start_time', { ascending: true })

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: data || [], error: null }
}

export async function updateScheduleItem(id: string, input: {
  title?: string
  description?: string
  start_time?: string
  end_time?: string
  location_detail?: string
  responsible_user_id?: string
  display_order?: number
  is_active?: boolean
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = updateScheduleItemSchema.parse(input)

  const { data: schedule } = await supabase
    .from('picnic_schedules')
    .select('picnic_id')
    .eq('id', id)
    .single()

  if (!schedule) {
    return { data: null, error: 'Schedule item not found' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', schedule.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase
    .from('picnic_schedules')
    .update(validatedInput)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${schedule.picnic_id}`)

  return { data, error: null }
}

export async function deleteScheduleItem(id: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { error: 'Unauthorized' }
  }

  const { data: schedule } = await supabase
    .from('picnic_schedules')
    .select('picnic_id')
    .eq('id', id)
    .single()

  if (!schedule) {
    return { error: 'Schedule item not found' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', schedule.picnic_id)
    .single()

  if (!picnic) {
    return { error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { error: 'Insufficient permissions' }
  }

  const { error } = await supabase
    .from('picnic_schedules')
    .delete()
    .eq('id', id)

  if (error) {
    return { error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${schedule.picnic_id}`)

  return { error: null }
}

// --- Menu Item Actions ---

export async function createMenuItem(input: {
  picnic_id: string
  name: string
  description?: string
  category: 'APPETIZER' | 'MAIN' | 'DESSERT' | 'DRINK' | 'SNACK' | 'OTHER'
  dietary_tags?: string[]
  estimated_cost_paise?: number
  assigned_to?: string
  quantity?: number
  unit?: string
  is_potluck?: boolean
  status?: 'PLANNED' | 'CONFIRMED' | 'PREPARING' | 'READY' | 'SERVED'
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = createMenuItemSchema.parse(input)

  // Check picnic permissions
  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', validatedInput.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase
    .from('menu_items')
    .insert(validatedInput)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${validatedInput.picnic_id}`)

  return { data, error: null }
}

export async function getPicnicMenu(picnicId: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const { data, error } = await supabase
    .from('menu_items')
    .select(`
      *,
      assigned_user:profiles!assigned_to(id, full_name, avatar_url)
    `)
    .eq('picnic_id', picnicId)
    .order('category', { ascending: true })
    .order('name', { ascending: true })

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: data || [], error: null }
}

export async function getUserAssignedMenuItems() {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const { data, error } = await supabase
    .from('menu_items')
    .select(`
      *,
      picnic:picnics(id, name, start_date, family_id),
      assigned_user:profiles!assigned_to(id, full_name, avatar_url)
    `)
    .eq('assigned_to', user.id)
    .order('status', { ascending: true })
    .order('created_at', { ascending: false })

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: data || [], error: null }
}

export async function updateMenuItem(id: string, input: {
  name?: string
  description?: string
  category?: 'APPETIZER' | 'MAIN' | 'DESSERT' | 'DRINK' | 'SNACK' | 'OTHER'
  dietary_tags?: string[]
  estimated_cost_paise?: number
  assigned_to?: string
  quantity?: number
  unit?: string
  is_potluck?: boolean
  status?: 'PLANNED' | 'CONFIRMED' | 'PREPARING' | 'READY' | 'SERVED'
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = updateMenuItemSchema.parse(input)

  const { data: item } = await supabase
    .from('menu_items')
    .select('picnic_id, assigned_to')
    .eq('id', id)
    .single()

  if (!item) {
    return { data: null, error: 'Menu item not found' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', item.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  // Allow update if user is admin OR assigned to the item
  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  const isAdmin = membership && ['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)
  const isAssigned = item.assigned_to === user.id

  if (!isAdmin && !isAssigned) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase
    .from('menu_items')
    .update(validatedInput)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${item.picnic_id}`)

  return { data, error: null }
}

export async function deleteMenuItem(id: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { error: 'Unauthorized' }
  }

  const { data: item } = await supabase
    .from('menu_items')
    .select('picnic_id')
    .eq('id', id)
    .single()

  if (!item) {
    return { error: 'Menu item not found' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', item.picnic_id)
    .single()

  if (!picnic) {
    return { error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { error: 'Insufficient permissions' }
  }

  const { error } = await supabase
    .from('menu_items')
    .delete()
    .eq('id', id)

  if (error) {
    return { error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${item.picnic_id}`)

  return { error: null }
}

// --- Budget Category Actions ---

export async function createBudgetCategory(input: {
  picnic_id: string
  name: string
  description?: string
  allocated_amount_paise: number
  display_order?: number
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = createBudgetCategorySchema.parse(input)

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', validatedInput.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase
    .from('budget_categories')
    .insert(validatedInput)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  // Create corresponding budget entry
  await supabase
    .from('budgets')
    .insert({
      picnic_id: validatedInput.picnic_id,
      category_id: data.id,
      spent_amount_paise: 0,
      committed_amount_paise: 0,
    })

  revalidatePath(`/dashboard/picnics/${validatedInput.picnic_id}`)

  return { data, error: null }
}

export async function getPicnicBudgetCategories(picnicId: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const { data, error } = await supabase
    .from('budget_categories')
    .select(`
      *,
      budget:budgets(*)
    `)
    .eq('picnic_id', picnicId)
    .order('display_order', { ascending: true })
    .order('name', { ascending: true })

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: data || [], error: null }
}

export async function updateBudgetCategory(id: string, input: {
  name?: string
  description?: string
  allocated_amount_paise?: number
  display_order?: number
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = updateBudgetCategorySchema.parse(input)

  const { data: category } = await supabase
    .from('budget_categories')
    .select('picnic_id')
    .eq('id', id)
    .single()

  if (!category) {
    return { data: null, error: 'Budget category not found' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', category.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase
    .from('budget_categories')
    .update(validatedInput)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${category.picnic_id}`)

  return { data, error: null }
}

export async function deleteBudgetCategory(id: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { error: 'Unauthorized' }
  }

  const { data: category } = await supabase
    .from('budget_categories')
    .select('picnic_id')
    .eq('id', id)
    .single()

  if (!category) {
    return { error: 'Budget category not found' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', category.picnic_id)
    .single()

  if (!picnic) {
    return { error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { error: 'Insufficient permissions' }
  }

  // Delete budget entry first
  await supabase
    .from('budgets')
    .delete()
    .eq('category_id', id)

  const { error } = await supabase
    .from('budget_categories')
    .delete()
    .eq('id', id)

  if (error) {
    return { error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${category.picnic_id}`)

  return { error: null }
}

// --- Budget Actions ---

export async function updateBudget(input: {
  picnic_id: string
  category_id: string
  spent_amount_paise?: number
  committed_amount_paise?: number
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = updateBudgetSchema.parse(input)

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', validatedInput.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase
    .from('budgets')
    .upsert(validatedInput, {
      onConflict: 'picnic_id,category_id',
    })
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${validatedInput.picnic_id}`)

  return { data, error: null }
}

export async function getPicnicBudgetSummary(picnicId: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const { data, error } = await supabase.rpc('get_picnic_budget_summary', {
    picnic_uuid: picnicId,
    requesting_user: user.id,
  })

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: data || [], error: null }
}

export async function deleteBudget(picnicId: string, categoryId: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { error: 'Unauthorized' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', picnicId)
    .single()

  if (!picnic) {
    return { error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { error: 'Insufficient permissions' }
  }

  const { error } = await supabase
    .from('budgets')
    .delete()
    .eq('picnic_id', picnicId)
    .eq('category_id', categoryId)

  if (error) {
    return { error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${picnicId}`)

  return { error: null }
}

export async function createBudget(input: {
  picnic_id: string
  category_id: string
  family_id: string
  amount: number
  status?: 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED'
  notes?: string
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = createBudgetSchema.parse(input)

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', validatedInput.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase
    .from('budgets')
    .insert(validatedInput)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${validatedInput.picnic_id}`)

  return { data, error: null }
}

export async function updateBudgetEntry(id: string, input: {
  category_id?: string
  family_id?: string
  amount?: number
  status?: 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED'
  notes?: string
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = updateBudgetEntrySchema.parse(input)

  const { data: budget } = await supabase
    .from('budgets')
    .select('picnic_id, category_id, family_id')
    .eq('id', id)
    .single()

  if (!budget) {
    return { data: null, error: 'Budget entry not found' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', budget.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase
    .from('budgets')
    .update(validatedInput)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${budget.picnic_id}`)

  return { data, error: null }
}

export async function deleteBudgetEntry(id: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { error: 'Unauthorized' }
  }

  const { data: budget } = await supabase
    .from('budgets')
    .select('picnic_id')
    .eq('id', id)
    .single()

  if (!budget) {
    return { error: 'Budget entry not found' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', budget.picnic_id)
    .single()

  if (!picnic) {
    return { error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (!membership || !['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) {
    return { error: 'Insufficient permissions' }
  }

  const { error } = await supabase
    .from('budgets')
    .delete()
    .eq('id', id)

  if (error) {
    return { error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${budget.picnic_id}`)

  return { error: null }
}

export async function getPicnicBudgets(picnicId: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', picnicId)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data, error } = await supabase
    .from('budgets')
    .select('*, category:budget_categories(*)')
    .eq('picnic_id', picnicId)

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: data || [], error: null }
}

// --- Contribution Adjustment Actions ---

export async function createContributionAdjustment(input: {
  contribution_id: string
  adjustment_type: 'REFUND' | 'WAIVER' | 'CORRECTION' | 'PENALTY'
  amount_paise: number
  reason: string
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = createAdjustmentSchema.parse(input)

  // Verify contribution exists and user has permission
  const { data: contribution } = await supabase
    .from('contributions')
    .select('id, picnic_id, user_id')
    .eq('id', validatedInput.contribution_id)
    .single()

  if (!contribution) {
    return { data: null, error: 'Contribution not found' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', contribution.picnic_id)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  const isFamilyHead = await supabase.rpc('is_family_head', {
    user_uuid: user.id,
    family_uuid: picnic.family_id,
  })

  const { data: userRoles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  const isAdmin = userRoles?.some(r => r.role === 'SUPER_ADMIN' || r.role === 'PICNIC_ADMIN') ?? false

  if (!(membership && ['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) && !isFamilyHead.data && !isAdmin) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase
    .from('contribution_adjustments')
    .insert({
      ...validatedInput,
      adjusted_by: user.id,
    })
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  revalidatePath(`/dashboard/picnics/${contribution.picnic_id}`)

  return { data, error: null }
}

export async function getPicnicContributionAdjustments(picnicId: string) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const { data: picnic } = await supabase
    .from('picnics')
    .select('family_id')
    .eq('id', picnicId)
    .single()

  if (!picnic) {
    return { data: null, error: 'Picnic not found' }
  }

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', picnic.family_id)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  const isFamilyHead = await supabase.rpc('is_family_head', {
    user_uuid: user.id,
    family_uuid: picnic.family_id,
  })

  const { data: userRoles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  const isAdmin = userRoles?.some(r => r.role === 'SUPER_ADMIN' || r.role === 'PICNIC_ADMIN') ?? false

  if (!(membership && ['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) && !isFamilyHead.data && !isAdmin) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase.rpc('get_picnic_contribution_adjustments', {
    picnic_uuid: picnicId,
  })

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: data || [], error: null }
}

export async function updateContributionAdjustment(id: string, input: {
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'APPLIED'
  approved_by?: string
}) {
  const supabase = await createClient()
  const { user } = await getCurrentUser()

  if (!user) {
    return { data: null, error: 'Unauthorized' }
  }

  const validatedInput = updateAdjustmentSchema.parse(input)

  const { data: adjustment } = await supabase
    .from('contribution_adjustments')
    .select(`
      id,
      contribution_id,
      adjusted_by,
      approved_by,
      contributions!inner(
        picnic_id,
        picnics!inner(family_id)
      )
    `)
    .eq('id', id)
    .single()

  if (!adjustment) {
    return { data: null, error: 'Adjustment not found' }
  }

  const picnic = (adjustment.contributions as any).picnics
  const familyId = picnic.family_id

  // Check if user is approver or has admin rights
  const isApprover = adjustment.approved_by === user.id

  const { data: membership } = await supabase
    .from('family_members')
    .select('role')
    .eq('family_id', familyId)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  const isFamilyHead = await supabase.rpc('is_family_head', {
    user_uuid: user.id,
    family_uuid: familyId,
  })

  const { data: userRoles } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  const isAdmin = userRoles?.some(r => r.role === 'SUPER_ADMIN' || r.role === 'PICNIC_ADMIN') ?? false

  if (!isApprover && !(membership && ['FAMILY_ADMIN', 'PICNIC_ADMIN'].includes(membership.role)) && !isFamilyHead.data && !isAdmin) {
    return { data: null, error: 'Insufficient permissions' }
  }

  const { data, error } = await supabase
    .from('contribution_adjustments')
    .update(validatedInput)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  // If status changed to APPROVED, apply the adjustment to contribution
  if (validatedInput.status === 'APPROVED') {
    await supabase.rpc('apply_contribution_adjustment', { adjustment_id: id })
  }

  revalidatePath(`/dashboard/picnics/${picnic.id}`)

  return { data, error: null }
}