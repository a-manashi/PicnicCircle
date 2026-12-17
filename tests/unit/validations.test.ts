import { describe, expect, it } from 'vitest'
import {
  signInSchema,
  signUpSchema,
  acceptInvitationSchema,
  createInvitationSchema,
} from '@/modules/auth/validations'
import { createFamilySchema, addFamilyMemberSchema } from '@/modules/families/validations'
import { createPicnicSchema, rsvpSchema, picnicStatusSchema } from '@/modules/picnics/validations'
import { updateMemberRoleSchema } from '@/modules/members/validations'

describe('auth validations', () => {
  it('accepts valid sign-in credentials', () => {
    const result = signInSchema.safeParse({
      email: 'member@example.com',
      password: 'password1',
    })
    expect(result.success).toBe(true)
  })

  it('rejects weak passwords on signup', () => {
    const result = signUpSchema.safeParse({
      email: 'member@example.com',
      password: 'short',
      confirmPassword: 'short',
      fullName: 'Ada Lovelace',
      invitationToken: 'abc',
    })
    expect(result.success).toBe(false)
  })

  it('requires matching passwords for invitation acceptance', () => {
    const result = acceptInvitationSchema.safeParse({
      token: 'raw-token',
      password: 'password1',
      confirmPassword: 'password2',
      fullName: 'Ada Lovelace',
    })
    expect(result.success).toBe(false)
  })

  it('rejects SUPER_ADMIN invitation role', () => {
    const result = createInvitationSchema.safeParse({
      email: 'new@example.com',
      role: 'SUPER_ADMIN',
    })
    expect(result.success).toBe(false)
  })
})

describe('family / picnic / member validations', () => {
  it('validates family creation', () => {
    expect(createFamilySchema.safeParse({ name: 'Patel' }).success).toBe(true)
    expect(createFamilySchema.safeParse({ name: 'A' }).success).toBe(false)
  })

  it('validates picnic create + RSVP enums', () => {
    const picnic = createPicnicSchema.safeParse({
      family_id: '11111111-1111-4111-8111-111111111111',
      name: 'Winter Picnic',
      start_date: new Date().toISOString(),
    })
    expect(picnic.success).toBe(true)
    expect(picnicStatusSchema.safeParse('PUBLISHED').success).toBe(true)
    expect(
      rsvpSchema.safeParse({
        picnic_id: '11111111-1111-4111-8111-111111111111',
        member_id: '22222222-2222-4222-8222-222222222222',
        status: 'GOING',
      }).success
    ).toBe(true)
  })

  it('validates member role updates', () => {
    expect(
      updateMemberRoleSchema.safeParse({
        memberId: '11111111-1111-4111-8111-111111111111',
        role: 'HEAD',
      }).success
    ).toBe(true)
  })

  it('validates add family member payload', () => {
    expect(
      addFamilyMemberSchema.safeParse({
        email: 'child@example.com',
        role: 'child',
        fullName: 'Kid Example',
      }).success
    ).toBe(true)
  })
})
