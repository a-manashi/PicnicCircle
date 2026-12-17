import { describe, expect, it } from 'vitest'
import {
  createScheduleItemSchema,
  updateScheduleItemSchema,
} from '@/modules/picnics/validations'

describe('Schedule Management Validations', () => {
  describe('createScheduleItemSchema', () => {
    it('accepts valid schedule data', () => {
      const result = createScheduleItemSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        title: 'Opening Ceremony',
        description: 'Welcome everyone',
        location_detail: 'Main Stage',
        start_time: '10:00',
        end_time: '11:00',
        display_order: 1,
        responsible_user_id: '123e4567-e89b-12d3-a456-426614174001',
      })
      expect(result.success).toBe(true)
    })

    it('rejects missing required fields', () => {
      const result = createScheduleItemSchema.safeParse({})
      expect(result.success).toBe(false)
    })

    it('rejects invalid time format', () => {
      const result = createScheduleItemSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        title: 'Test',
        start_time: 'invalid',
        end_time: '11:00',
      })
      expect(result.success).toBe(false)
    })

    it('accepts optional fields', () => {
      const result = createScheduleItemSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        title: 'Minimal Schedule',
        start_time: '10:00',
        end_time: '11:00',
      })
      expect(result.success).toBe(true)
    })

    it('accepts end_time before start_time (no cross-field validation)', () => {
      const result = createScheduleItemSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        title: 'Test',
        start_time: '14:00',
        end_time: '10:00',
      })
      expect(result.success).toBe(true)
    })
  })

  describe('updateScheduleItemSchema', () => {
    it('accepts partial updates', () => {
      const result = updateScheduleItemSchema.safeParse({
        title: 'Updated Title',
      })
      expect(result.success).toBe(true)
    })

    it('does not require id field', () => {
      const result = updateScheduleItemSchema.safeParse({ title: 'Test' })
      expect(result.success).toBe(true)
    })

    it('accepts all fields as optional', () => {
      const result = updateScheduleItemSchema.safeParse({
        display_order: 5,
        location_detail: 'New Location',
      })
      expect(result.success).toBe(true)
    })
  })
})