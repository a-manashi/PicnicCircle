import { z } from 'zod'

// --- Picnic Core Schemas ---
export const createPicnicSchema = z.object({
  family_id: z.string().uuid('Invalid family ID'),
  name: z.string().min(1, 'Picnic name is required').max(200, 'Name too long'),
  description: z.string().max(2000, 'Description too long').optional(),
  location: z.string().max(500, 'Location too long').optional(),
  start_date: z.string().datetime('Invalid start date'),
  end_date: z.string().datetime('Invalid end date').optional(),
  timezone: z.string().default('Asia/Kolkata'),
  max_attendees: z.number().int().positive().optional(),
  is_public: z.boolean().default(false),
  requires_rsvp: z.boolean().default(true),
  rsvp_deadline: z.string().datetime('Invalid RSVP deadline').optional(),
  venue_id: z.string().uuid('Invalid venue ID').optional(),
})

export const picnicStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED'])

export const updatePicnicSchema = createPicnicSchema.partial().extend({
  status: picnicStatusSchema.optional(),
})

export type PicnicStatus = z.infer<typeof picnicStatusSchema>

export const picnicFiltersSchema = z.object({
  family_id: z.string().uuid().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED']).optional(),
  upcoming: z.boolean().optional(),
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(20),
})

export const rsvpSchema = z.object({
  picnic_id: z.string().uuid('Invalid picnic ID'),
  member_id: z.string().uuid('Invalid member ID'),
  status: z.enum(['GOING', 'NOT_GOING', 'MAYBE']),
  adults_count: z.number().int().min(0).default(1),
  children_count: z.number().int().min(0).default(0),
  dietary_notes: z.string().max(1000).optional(),
})

// --- Venue Schemas ---
export const createVenueSchema = z.object({
  name: z.string().min(1, 'Venue name is required').max(200, 'Name too long'),
  address: z.string().min(1, 'Address is required').max(500, 'Address too long'),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  capacity: z.number().int().positive().optional(),
  amenities: z.array(z.string()).optional(),
  contact_name: z.string().max(100).optional(),
  contact_phone: z.string().max(20).optional(),
  contact_email: z.string().email().optional(),
  pricing_info: z.record(z.string(), z.unknown()).optional(),
})

export const updateVenueSchema = createVenueSchema.partial().extend({
  is_active: z.boolean().optional(),
})

export const picnicVenueSchema = z.object({
  picnic_id: z.string().uuid('Invalid picnic ID'),
  venue_id: z.string().uuid('Invalid venue ID'),
  is_primary: z.boolean().default(false),
})

// --- Schedule Schemas ---
export const createScheduleItemSchema = z.object({
  picnic_id: z.string().uuid('Invalid picnic ID'),
  title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
  description: z.string().max(2000).optional(),
  start_time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
  end_time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
  location_detail: z.string().max(500).optional(),
  responsible_user_id: z.string().uuid().optional(),
  display_order: z.number().int().default(0),
})

export const updateScheduleItemSchema = createScheduleItemSchema.partial().extend({
  is_active: z.boolean().optional(),
})

// --- Menu Item Schemas ---
export const menuItemCategorySchema = z.enum(['APPETIZER', 'MAIN', 'DESSERT', 'DRINK', 'SNACK', 'OTHER'])

export const createMenuItemSchema = z.object({
  picnic_id: z.string().uuid('Invalid picnic ID'),
  name: z.string().min(1, 'Item name is required').max(200, 'Name too long'),
  description: z.string().max(2000).optional(),
  category: menuItemCategorySchema,
  dietary_tags: z.array(z.string()).optional(),
  estimated_cost_paise: z.number().int().min(0).optional(),
  assigned_to: z.string().uuid().optional(),
  quantity: z.number().int().positive().default(1),
  unit: z.string().max(50).optional(),
  is_potluck: z.boolean().default(false),
  status: z.enum(['PLANNED', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED']).default('PLANNED'),
})

export const updateMenuItemSchema = createMenuItemSchema.partial()

// --- Budget Schemas ---
export const createBudgetCategorySchema = z.object({
  picnic_id: z.string().uuid('Invalid picnic ID'),
  name: z.string().min(1, 'Category name is required').max(100, 'Name too long'),
  description: z.string().max(1000).optional(),
  allocated_amount_paise: z.number().int().min(0),
  display_order: z.number().int().default(0),
})

export const updateBudgetCategorySchema = createBudgetCategorySchema.partial()

export const updateBudgetSchema = z.object({
  picnic_id: z.string().uuid('Invalid picnic ID'),
  category_id: z.string().uuid('Invalid category ID'),
  spent_amount_paise: z.number().int().min(0).optional(),
  committed_amount_paise: z.number().int().min(0).optional(),
})

export const createBudgetSchema = z.object({
  picnic_id: z.string().uuid('Invalid picnic ID'),
  category_id: z.string().uuid('Invalid category ID'),
  family_id: z.string().uuid('Invalid family ID'),
  amount: z.number().int().min(0),
  status: z.enum(['PENDING', 'APPROVED', 'PAID', 'REJECTED']).default('PENDING'),
  notes: z.string().max(1000).optional(),
})

export const updateBudgetEntrySchema = createBudgetSchema.partial().omit({ picnic_id: true, category_id: true, family_id: true })

// --- Contribution Adjustment Schemas ---
export const adjustmentTypeSchema = z.enum(['REFUND', 'WAIVER', 'CORRECTION', 'PENALTY'])

export const createAdjustmentSchema = z.object({
  contribution_id: z.string().uuid('Invalid contribution ID'),
  adjustment_type: adjustmentTypeSchema,
  amount_paise: z.number().int(), // negative for refunds/waivers
  reason: z.string().min(1, 'Reason is required').max(2000),
})

export const updateAdjustmentSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'APPLIED']).optional(),
  approved_by: z.string().uuid().optional(),
})

// --- Type Exports ---
export type CreatePicnicInput = z.infer<typeof createPicnicSchema>
export type UpdatePicnicInput = z.infer<typeof updatePicnicSchema>
export type PicnicFilters = z.infer<typeof picnicFiltersSchema>
export type RsvpInput = z.infer<typeof rsvpSchema>
export type CreateVenueInput = z.infer<typeof createVenueSchema>
export type UpdateVenueInput = z.infer<typeof updateVenueSchema>
export type PicnicVenueInput = z.infer<typeof picnicVenueSchema>
export type CreateScheduleItemInput = z.infer<typeof createScheduleItemSchema>
export type UpdateScheduleItemInput = z.infer<typeof updateScheduleItemSchema>
export type CreateMenuItemInput = z.infer<typeof createMenuItemSchema>
export type UpdateMenuItemInput = z.infer<typeof updateMenuItemSchema>
export type CreateBudgetCategoryInput = z.infer<typeof createBudgetCategorySchema>
export type UpdateBudgetCategoryInput = z.infer<typeof updateBudgetCategorySchema>
export type UpdateBudgetInput = z.infer<typeof updateBudgetSchema>
export type CreateBudgetInput = z.infer<typeof createBudgetSchema>
export type UpdateBudgetEntryInput = z.infer<typeof updateBudgetEntrySchema>
export type CreateAdjustmentInput = z.infer<typeof createAdjustmentSchema>
export type UpdateAdjustmentInput = z.infer<typeof updateAdjustmentSchema>