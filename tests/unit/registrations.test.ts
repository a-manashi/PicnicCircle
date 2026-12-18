import { describe, expect, it } from 'vitest'
import {
  createRegistrationSchema,
  updateRegistrationSchema,
  addParticipantSchema,
  checkInParticipantSchema,
  checkOutParticipantSchema,
  cancelRegistrationSchema,
  confirmRegistrationSchema,
  getRegistrationsFilterSchema,
  listRegistrationsQuerySchema,
  registrationStatusSchema,
  participantRoleSchema,
  attendanceStatusSchema,
} from '@/modules/registrations/validations'

describe('registration validations', () => {
  const validPicnicId = '11111111-1111-4111-8111-111111111111'
  const validFamilyId = '22222222-2222-4222-8222-222222222222'
  const validRegistrationId = '33333333-3333-4333-8333-333333333333'
  const validMemberId = '44444444-4444-4444-8444-444444444444'
  const validParticipantId = '55555555-5555-4555-8555-555555555555'

  describe('enums', () => {
    it('validates registration status enum', () => {
      expect(registrationStatusSchema.safeParse('DRAFT').success).toBe(true)
      expect(registrationStatusSchema.safeParse('CONFIRMED').success).toBe(true)
      expect(registrationStatusSchema.safeParse('CANCELLED').success).toBe(true)
      expect(registrationStatusSchema.safeParse('PENDING').success).toBe(false)
    })

    it('validates participant role enum', () => {
      expect(participantRoleSchema.safeParse('ADULT').success).toBe(true)
      expect(participantRoleSchema.safeParse('CHILD').success).toBe(true)
      expect(participantRoleSchema.safeParse('SENIOR').success).toBe(false)
    })

    it('validates attendance status enum', () => {
      expect(attendanceStatusSchema.safeParse('NOT_CHECKED_IN').success).toBe(true)
      expect(attendanceStatusSchema.safeParse('CHECKED_IN').success).toBe(true)
      expect(attendanceStatusSchema.safeParse('CHECKED_OUT').success).toBe(true)
      expect(attendanceStatusSchema.safeParse('ABSENT').success).toBe(false)
    })
  })

  describe('createRegistrationSchema', () => {
    it('accepts valid create registration input', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: validFamilyId,
        total_adults: 2,
        total_children: 1,
        dietary_notes: 'Vegetarian',
        transport_needed: true,
        special_requests: 'Need wheelchair access',
        participant_ids: [validMemberId],
      })
      expect(result.success).toBe(true)
    })

    it('accepts minimal create registration input', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: validFamilyId,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.total_adults).toBe(0)
        expect(result.data.total_children).toBe(0)
        expect(result.data.transport_needed).toBe(false)
        expect(result.data.participant_ids).toEqual([])
      }
    })

    it('rejects invalid picnic_id', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: 'not-a-uuid',
        family_id: validFamilyId,
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid family_id', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: 'not-a-uuid',
      })
      expect(result.success).toBe(false)
    })

    it('rejects negative total_adults', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: validFamilyId,
        total_adults: -1,
      })
      expect(result.success).toBe(false)
    })

    it('rejects total_adults > 50', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: validFamilyId,
        total_adults: 51,
      })
      expect(result.success).toBe(false)
    })

    it('rejects negative total_children', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: validFamilyId,
        total_children: -1,
      })
      expect(result.success).toBe(false)
    })

    it('rejects total_children > 50', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: validFamilyId,
        total_children: 51,
      })
      expect(result.success).toBe(false)
    })

    it('rejects dietary_notes > 2000 chars', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: validFamilyId,
        dietary_notes: 'a'.repeat(2001),
      })
      expect(result.success).toBe(false)
    })

    it('rejects special_requests > 2000 chars', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: validFamilyId,
        special_requests: 'a'.repeat(2001),
      })
      expect(result.success).toBe(false)
    })

    it('rejects participant_ids > 50', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: validFamilyId,
        participant_ids: Array(51).fill(validMemberId),
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid participant ID in array', () => {
      const result = createRegistrationSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: validFamilyId,
        participant_ids: ['not-a-uuid'],
      })
      expect(result.success).toBe(false)
    })
  })

  describe('updateRegistrationSchema', () => {
    it('accepts valid update registration input', () => {
      const result = updateRegistrationSchema.safeParse({
        total_adults: 3,
        total_children: 2,
        dietary_notes: 'Updated notes',
        transport_needed: false,
        special_requests: 'Updated requests',
      })
      expect(result.success).toBe(true)
    })

    it('accepts partial update', () => {
      const result = updateRegistrationSchema.safeParse({
        total_adults: 3,
      })
      expect(result.success).toBe(true)
    })

    it('accepts empty object', () => {
      const result = updateRegistrationSchema.safeParse({})
      expect(result.success).toBe(true)
    })

    it('rejects negative total_adults', () => {
      const result = updateRegistrationSchema.safeParse({
        total_adults: -1,
      })
      expect(result.success).toBe(false)
    })

    it('rejects total_adults > 50', () => {
      const result = updateRegistrationSchema.safeParse({
        total_adults: 51,
      })
      expect(result.success).toBe(false)
    })

    it('rejects dietary_notes > 2000 chars', () => {
      const result = updateRegistrationSchema.safeParse({
        dietary_notes: 'a'.repeat(2001),
      })
      expect(result.success).toBe(false)
    })

    it('rejects special_requests > 2000 chars', () => {
      const result = updateRegistrationSchema.safeParse({
        special_requests: 'a'.repeat(2001),
      })
      expect(result.success).toBe(false)
    })
  })

  describe('addParticipantSchema', () => {
    it('accepts valid add participant input', () => {
      const result = addParticipantSchema.safeParse({
        registration_id: validRegistrationId,
        family_member_id: validMemberId,
      })
      expect(result.success).toBe(true)
    })

    it('rejects invalid registration_id', () => {
      const result = addParticipantSchema.safeParse({
        registration_id: 'not-a-uuid',
        family_member_id: validMemberId,
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid family_member_id', () => {
      const result = addParticipantSchema.safeParse({
        registration_id: validRegistrationId,
        family_member_id: 'not-a-uuid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('checkInParticipantSchema', () => {
    it('accepts valid check-in input', () => {
      const result = checkInParticipantSchema.safeParse({
        registration_id: validRegistrationId,
        participant_id: validParticipantId,
      })
      expect(result.success).toBe(true)
    })

    it('rejects invalid registration_id', () => {
      const result = checkInParticipantSchema.safeParse({
        registration_id: 'not-a-uuid',
        participant_id: validParticipantId,
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid participant_id', () => {
      const result = checkInParticipantSchema.safeParse({
        registration_id: validRegistrationId,
        participant_id: 'not-a-uuid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('checkOutParticipantSchema', () => {
    it('accepts valid check-out input', () => {
      const result = checkOutParticipantSchema.safeParse({
        registration_id: validRegistrationId,
        participant_id: validParticipantId,
      })
      expect(result.success).toBe(true)
    })

    it('rejects invalid registration_id', () => {
      const result = checkOutParticipantSchema.safeParse({
        registration_id: 'not-a-uuid',
        participant_id: validParticipantId,
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid participant_id', () => {
      const result = checkOutParticipantSchema.safeParse({
        registration_id: validRegistrationId,
        participant_id: 'not-a-uuid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('cancelRegistrationSchema', () => {
    it('accepts valid cancel registration input', () => {
      const result = cancelRegistrationSchema.safeParse({
        registration_id: validRegistrationId,
        reason: 'Schedule conflict',
      })
      expect(result.success).toBe(true)
    })

    it('rejects empty reason', () => {
      const result = cancelRegistrationSchema.safeParse({
        registration_id: validRegistrationId,
        reason: '',
      })
      expect(result.success).toBe(false)
    })

    it('rejects reason > 500 chars', () => {
      const result = cancelRegistrationSchema.safeParse({
        registration_id: validRegistrationId,
        reason: 'a'.repeat(501),
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid registration_id', () => {
      const result = cancelRegistrationSchema.safeParse({
        registration_id: 'not-a-uuid',
        reason: 'Valid reason',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('confirmRegistrationSchema', () => {
    it('accepts valid confirm registration input', () => {
      const result = confirmRegistrationSchema.safeParse({
        registration_id: validRegistrationId,
      })
      expect(result.success).toBe(true)
    })

    it('rejects invalid registration_id', () => {
      const result = confirmRegistrationSchema.safeParse({
        registration_id: 'not-a-uuid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('getRegistrationsFilterSchema', () => {
    it('accepts valid filter', () => {
      const result = getRegistrationsFilterSchema.safeParse({
        picnic_id: validPicnicId,
        status: 'CONFIRMED',
        family_id: validFamilyId,
      })
      expect(result.success).toBe(true)
    })

    it('accepts minimal filter', () => {
      const result = getRegistrationsFilterSchema.safeParse({
        picnic_id: validPicnicId,
      })
      expect(result.success).toBe(true)
    })

    it('rejects invalid picnic_id', () => {
      const result = getRegistrationsFilterSchema.safeParse({
        picnic_id: 'not-a-uuid',
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid status', () => {
      const result = getRegistrationsFilterSchema.safeParse({
        picnic_id: validPicnicId,
        status: 'INVALID',
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid family_id', () => {
      const result = getRegistrationsFilterSchema.safeParse({
        picnic_id: validPicnicId,
        family_id: 'not-a-uuid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('listRegistrationsQuerySchema', () => {
    it('accepts valid query params', () => {
      const result = listRegistrationsQuerySchema.safeParse({
        page: 1,
        limit: 20,
        status: 'CONFIRMED',
        search: 'Smith',
        sort_by: 'created_at',
        sort_order: 'desc',
      })
      expect(result.success).toBe(true)
    })

    it('uses defaults for optional fields', () => {
      const result = listRegistrationsQuerySchema.safeParse({})
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.page).toBe(1)
        expect(result.data.limit).toBe(20)
        expect(result.data.sort_by).toBe('created_at')
        expect(result.data.sort_order).toBe('desc')
      }
    })

    it('coerces page and limit from strings', () => {
      const result = listRegistrationsQuerySchema.safeParse({
        page: '2',
        limit: '50',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.page).toBe(2)
        expect(result.data.limit).toBe(50)
      }
    })

    it('rejects page < 1', () => {
      const result = listRegistrationsQuerySchema.safeParse({
        page: 0,
      })
      expect(result.success).toBe(false)
    })

    it('rejects limit < 1', () => {
      const result = listRegistrationsQuerySchema.safeParse({
        limit: 0,
      })
      expect(result.success).toBe(false)
    })

    it('rejects limit > 100', () => {
      const result = listRegistrationsQuerySchema.safeParse({
        limit: 101,
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid status', () => {
      const result = listRegistrationsQuerySchema.safeParse({
        status: 'INVALID',
      })
      expect(result.success).toBe(false)
    })

    it('rejects search > 100 chars', () => {
      const result = listRegistrationsQuerySchema.safeParse({
        search: 'a'.repeat(101),
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid sort_by', () => {
      const result = listRegistrationsQuerySchema.safeParse({
        sort_by: 'invalid',
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid sort_order', () => {
      const result = listRegistrationsQuerySchema.safeParse({
        sort_order: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })
})