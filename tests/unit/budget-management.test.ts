import { describe, expect, it } from 'vitest'
import {
  createBudgetCategorySchema,
  updateBudgetCategorySchema,
  createBudgetSchema,
  updateBudgetSchema,
  updateBudgetEntrySchema,
} from '@/modules/picnics/validations'

describe('Budget Management Validations', () => {
  describe('createBudgetCategorySchema', () => {
    it('accepts valid budget category data', () => {
      const result = createBudgetCategorySchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Food & Drinks',
        description: 'All food and beverage expenses',
        allocated_amount_paise: 500000,
        display_order: 1,
      })
      expect(result.success).toBe(true)
    })

    it('rejects missing required fields', () => {
      const result = createBudgetCategorySchema.safeParse({})
      expect(result.success).toBe(false)
    })

    it('accepts optional fields', () => {
      const result = createBudgetCategorySchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Minimal Category',
        allocated_amount_paise: 0,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('updateBudgetCategorySchema', () => {
    it('accepts partial updates', () => {
      const result = updateBudgetCategorySchema.safeParse({
        name: 'Updated Category',
      })
      expect(result.success).toBe(true)
    })

    it('does not require id field', () => {
      const result = updateBudgetCategorySchema.safeParse({ name: 'Test' })
      expect(result.success).toBe(true)
    })
  })

  describe('createBudgetSchema', () => {
    it('accepts valid budget data', () => {
      const result = createBudgetSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        category_id: '123e4567-e89b-12d3-a456-426614174001',
        family_id: '123e4567-e89b-12d3-a456-426614174002',
        amount: 500000,
        status: 'PENDING',
        notes: 'Food budget',
      })
      expect(result.success).toBe(true)
    })

    it('rejects missing required fields', () => {
      const result = createBudgetSchema.safeParse({})
      expect(result.success).toBe(false)
    })

    it('rejects negative amount', () => {
      const result = createBudgetSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        category_id: '123e4567-e89b-12d3-a456-426614174001',
        family_id: '123e4567-e89b-12d3-a456-426614174002',
        amount: -1000,
      })
      expect(result.success).toBe(false)
    })

    it('accepts zero amount', () => {
      const result = createBudgetSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        category_id: '123e4567-e89b-12d3-a456-426614174001',
        family_id: '123e4567-e89b-12d3-a456-426614174002',
        amount: 0,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('updateBudgetEntrySchema', () => {
    it('accepts partial updates', () => {
      const result = updateBudgetEntrySchema.safeParse({
        amount: 750000,
        status: 'APPROVED',
      })
      expect(result.success).toBe(true)
    })

    it('allows picnic_id, category_id, family_id as optional (omitted from output)', () => {
      const result = updateBudgetEntrySchema.safeParse({
        amount: 1000,
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
      })
      expect(result.success).toBe(true)
    })
  })
})