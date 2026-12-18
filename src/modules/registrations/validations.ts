import { z } from 'zod';
import type { RegistrationStatus, ParticipantRole, AttendanceStatus } from '@/lib/supabase/types';

// Registration status enum
export const registrationStatusSchema = z.enum(['DRAFT', 'CONFIRMED', 'CANCELLED']);

// Participant role enum
export const participantRoleSchema = z.enum(['ADULT', 'CHILD']);

// Attendance status enum
export const attendanceStatusSchema = z.enum(['NOT_CHECKED_IN', 'CHECKED_IN', 'CHECKED_OUT']);

// Create registration input validation
export const createRegistrationSchema = z.object({
  picnic_id: z.string().uuid('Invalid picnic ID'),
  family_id: z.string().uuid('Invalid family ID'),
  total_adults: z.number().int().min(0, 'Total adults must be non-negative').max(50, 'Too many adults').default(0),
  total_children: z.number().int().min(0, 'Total children must be non-negative').max(50, 'Too many children').default(0),
  dietary_notes: z.string().max(2000, 'Dietary notes too long').optional(),
  transport_needed: z.boolean().optional().default(false),
  special_requests: z.string().max(2000, 'Special requests too long').optional(),
  participant_ids: z.array(z.string().uuid('Invalid participant ID')).max(50, 'Too many participants').default([]),
});

// Update registration input validation
export const updateRegistrationSchema = z.object({
  total_adults: z.number().int().min(0).max(50).optional(),
  total_children: z.number().int().min(0).max(50).optional(),
  dietary_notes: z.string().max(2000).optional(),
  transport_needed: z.boolean().optional(),
  special_requests: z.string().max(2000).optional(),
});

// Add participant input validation
export const addParticipantSchema = z.object({
  registration_id: z.string().uuid('Invalid registration ID'),
  family_member_id: z.string().uuid('Invalid family member ID'),
  participant_role: participantRoleSchema.default('ADULT'),
});

// Check-in participant input validation
export const checkInParticipantSchema = z.object({
  registration_id: z.string().uuid('Invalid registration ID'),
  participant_id: z.string().uuid('Invalid participant ID'),
});

// Check-out participant input validation
export const checkOutParticipantSchema = z.object({
  registration_id: z.string().uuid('Invalid registration ID'),
  participant_id: z.string().uuid('Invalid participant ID'),
});

// Alias exports for API routes
export const checkInSchema = checkInParticipantSchema;
export const checkOutSchema = checkOutParticipantSchema;

// Cancel registration input validation
export const cancelRegistrationSchema = z.object({
  registration_id: z.string().uuid('Invalid registration ID'),
  reason: z.string().min(1, 'Cancellation reason is required').max(500, 'Reason too long'),
});

// Confirm registration input validation
export const confirmRegistrationSchema = z.object({
  registration_id: z.string().uuid('Invalid registration ID'),
});

// Get registrations filter validation
export const getRegistrationsFilterSchema = z.object({
  picnic_id: z.string().uuid('Invalid picnic ID'),
  status: registrationStatusSchema.optional(),
  family_id: z.string().uuid('Invalid family ID').optional(),
});

// Query params for listing registrations
export const listRegistrationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: registrationStatusSchema.optional(),
  search: z.string().max(100).optional(),
  sort_by: z.enum(['created_at', 'status', 'family_name', 'total_adults', 'total_children']).default('created_at'),
  sort_order: z.enum(['asc', 'desc']).default('desc'),
});

// Remove participant input validation
export const removeParticipantSchema = z.object({
  registration_id: z.string().uuid('Invalid registration ID'),
  participant_id: z.string().uuid('Invalid participant ID'),
});

// Registration filters validation (for API queries)
export const registrationFiltersSchema = z.object({
  family_id: z.string().uuid('Invalid family ID').optional(),
  picnic_id: z.string().uuid('Invalid picnic ID').optional(),
  status: registrationStatusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Type exports
export type CreateRegistrationInput = z.infer<typeof createRegistrationSchema>;
export type UpdateRegistrationInput = z.infer<typeof updateRegistrationSchema>;
export type AddParticipantInput = z.infer<typeof addParticipantSchema>;
export type CheckInParticipantInput = z.infer<typeof checkInParticipantSchema>;
export type CheckOutParticipantInput = z.infer<typeof checkOutParticipantSchema>;
export type RemoveParticipantInput = z.infer<typeof removeParticipantSchema>;
export type CancelRegistrationInput = z.infer<typeof cancelRegistrationSchema>;
export type ConfirmRegistrationInput = z.infer<typeof confirmRegistrationSchema>;
export type GetRegistrationsFilter = z.infer<typeof getRegistrationsFilterSchema>;
export type ListRegistrationsQuery = z.infer<typeof listRegistrationsQuerySchema>;
export type RegistrationFilters = z.infer<typeof registrationFiltersSchema>;