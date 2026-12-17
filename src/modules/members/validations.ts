import { z } from 'zod'

export const updateProfileSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name must be at most 100 characters').optional(),
  phone: z.string().regex(/^[\d\s\-\+\(\)]{10,}$/, 'Invalid phone number').optional().nullable(),
  dateOfBirth: z.string().date().optional().nullable(),
  avatarUrl: z.string().url('Invalid URL').optional().nullable(),
})

export const updateMemberRoleSchema = z.object({
  memberId: z.string().uuid('Invalid member ID'),
  role: z.enum(['HEAD', 'SPOUSE', 'CHILD', 'DEPENDENT']),
})

export const inviteMemberSchema = z.object({
  email: z.string().email('Invalid email address'),
  role: z.enum(['MEMBER', 'PICNIC_ADMIN']),
  familyId: z.string().uuid('Invalid family ID'),
  picnicId: z.string().uuid('Invalid picnic ID').optional(),
})

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>