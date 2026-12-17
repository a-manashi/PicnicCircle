import { z } from 'zod'

export const createFamilySchema = z.object({
  name: z.string().min(2, 'Family name must be at least 2 characters').max(100, 'Family name must be at most 100 characters'),
  description: z.string().max(500, 'Description must be at most 500 characters').optional(),
})

export const updateFamilySchema = z.object({
  name: z.string().min(2, 'Family name must be at least 2 characters').max(100, 'Family name must be at most 100 characters').optional(),
  description: z.string().max(500, 'Description must be at most 500 characters').optional(),
})

export const addFamilyMemberSchema = z.object({
  email: z.string().email('Invalid email address'),
  role: z.enum(['head', 'adult', 'child']),
  fullName: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name must be at most 100 characters'),
  phone: z.string().regex(/^[\d\s\-\+\(\)]{10,}$/, 'Invalid phone number').optional(),
  dateOfBirth: z.string().date().optional(),
})

export const updateFamilyMemberSchema = z.object({
  role: z.enum(['head', 'adult', 'child']).optional(),
  fullName: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name must be at most 100 characters').optional(),
  phone: z.string().regex(/^[\d\s\-\+\(\)]{10,}$/, 'Invalid phone number').optional().nullable(),
  dateOfBirth: z.string().date().optional().nullable(),
  displayOrder: z.number().int().min(0).optional(),
})

export const removeFamilyMemberSchema = z.object({
  memberId: z.string().uuid('Invalid member ID'),
})

export type CreateFamilyInput = z.infer<typeof createFamilySchema>
export type UpdateFamilyInput = z.infer<typeof updateFamilySchema>
export type AddFamilyMemberInput = z.infer<typeof addFamilyMemberSchema>
export type UpdateFamilyMemberInput = z.infer<typeof updateFamilyMemberSchema>
export type RemoveFamilyMemberInput = z.infer<typeof removeFamilyMemberSchema>