import { describe, expect, it } from 'vitest'
import {
  createMenuItemSchema,
  updateMenuItemSchema,
} from '@/modules/picnics/validations'

describe('Menu Management Validations', () => {
  describe('createMenuItemSchema', () => {
    it('accepts valid menu item data', () => {
      const result = createMenuItemSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'BBQ Chicken',
        category: 'MAIN',
        dietary_tags: ['gluten-free', 'dairy-free'],
        estimated_cost_paise: 150000,
        quantity: 50,
        assigned_to: '123e4567-e89b-12d3-a456-426614174001',
      })
      expect(result.success).toBe(true)
    })

    it('rejects missing required fields', () => {
      const result = createMenuItemSchema.safeParse({})
      expect(result.success).toBe(false)
    })

    it('rejects invalid category', () => {
      const result = createMenuItemSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Test',
        category: 'INVALID',
      })
      expect(result.success).toBe(false)
    })

    it('rejects negative cost', () => {
      const result = createMenuItemSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Test',
        category: 'MAIN',
        estimated_cost_paise: -100,
      })
      expect(result.success).toBe(false)
    })

    it('rejects negative quantity', () => {
      const result = createMenuItemSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Test',
        category: 'MAIN',
        estimated_cost_paise: 10000,
        quantity: -5,
      })
      expect(result.success).toBe(false)
    })

    it('accepts all valid categories', () => {
      const categories = ['APPETIZER', 'MAIN', 'DESSERT', 'DRINK', 'SNACK', 'OTHER']
      for (const category of categories) {
        const result = createMenuItemSchema.safeParse({
          picnic_id: '123e4567-e89b-12d3-a456-426614174000',
          name: 'Test',
          category,
        })
        expect(result.success).toBe(true)
      }
    })

    it('accepts optional fields as undefined', () => {
      const result = createMenuItemSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Simple Item',
        category: 'SNACK',
      })
      expect(result.success).toBe(true)
    })
  })

  describe('updateMenuItemSchema', () => {
    it('accepts partial updates', () => {
      const result = updateMenuItemSchema.safeParse({
        name: 'Updated Item',
      })
      expect(result.success).toBe(true)
    })

    it('does not require id field', () => {
      const result = updateMenuItemSchema.safeParse({ name: 'Test' })
      expect(result.success).toBe(true)
    })

    it('accepts all fields as optional', () => {
      const result = updateMenuItemSchema.safeParse({
        estimated_cost_paise: 200000,
        quantity: 100,
        dietary_tags: ['vegan'],
      })
      expect(result.success).toBe(true)
    })
  })
})