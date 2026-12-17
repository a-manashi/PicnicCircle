import { describe, expect, it } from 'vitest'
import {
  createAdjustmentSchema,
  updateAdjustmentSchema,
} from '@/modules/picnics/validations'

describe('Contribution Adjustments Validations', () => {
  describe('createAdjustmentSchema', () => {
    it('accepts valid contribution adjustment data', () => {
      const result = createAdjustmentSchema.safeParse({
        contribution_id: '123e4567-e89b-12d3-a456-426614174000',
        adjustment_type: 'REFUND',
        amount_paise: 50000,
        reason: 'Carpool discount',
      })
      expect(result.success).toBe(true)
    })

    it('rejects missing required fields', () => {
      const result = createAdjustmentSchema.safeParse({})
      expect(result.success).toBe(false)
    })

    it('rejects invalid adjustment type', () => {
      const result = createAdjustmentSchema.safeParse({
        contribution_id: '123e4567-e89b-12d3-a456-426614174000',
        adjustment_type: 'INVALID',
        amount_paise: 10000,
        reason: 'Test',
      })
      expect(result.success).toBe(false)
    })

    it('accepts all valid adjustment types', () => {
      const types = ['REFUND', 'WAIVER', 'CORRECTION', 'PENALTY']
      for (const type of types) {
        const result = createAdjustmentSchema.safeParse({
          contribution_id: '123e4567-e89b-12d3-a456-426614174000',
          adjustment_type: type,
          amount_paise: 10000,
          reason: 'Test',
        })
        expect(result.success).toBe(true)
      }
    })

    it('accepts zero amount', () => {
      const result = createAdjustmentSchema.safeParse({
        contribution_id: '123e4567-e89b-12d3-a456-426614174000',
        adjustment_type: 'CORRECTION',
        amount_paise: 0,
        reason: 'Test',
      })
      expect(result.success).toBe(true)
    })

    it('accepts negative amount for refunds', () => {
      const result = createAdjustmentSchema.safeParse({
        contribution_id: '123e4567-e89b-12d3-a456-426614174000',
        adjustment_type: 'REFUND',
        amount_paise: -25000,
        reason: 'Refund',
      })
      expect(result.success).toBe(true)
    })

    it('rejects missing reason', () => {
      const result = createAdjustmentSchema.safeParse({
        contribution_id: '123e4567-e89b-12d3-a456-426614174000',
        adjustment_type: 'WAIVER',
        amount_paise: 10000,
      })
      expect(result.success).toBe(false)
    })
  })

  describe('updateAdjustmentSchema', () => {
    it('accepts partial updates', () => {
      const result = updateAdjustmentSchema.safeParse({
        status: 'APPROVED',
      })
      expect(result.success).toBe(true)
    })

    it('accepts all fields as optional', () => {
      const result = updateAdjustmentSchema.safeParse({
        amount_paise: 15000,
        status: 'PENDING',
        approved_by: '123e4567-e89b-12d3-a456-426614174001',
      })
      expect(result.success).toBe(true)
    })

    it('rejects invalid status', () => {
      const result = updateAdjustmentSchema.safeParse({
        status: 'INVALID',
      })
      expect(result.success).toBe(false)
    })

    it('accepts all valid statuses', () => {
      const statuses = ['PENDING', 'APPROVED', 'REJECTED', 'APPLIED']
      for (const status of statuses) {
        const result = updateAdjustmentSchema.safeParse({
          status,
        })
        expect(result.success).toBe(true)
      }
    })
  })
})