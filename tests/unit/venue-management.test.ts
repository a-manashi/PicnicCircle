import { describe, expect, it } from 'vitest'
import {
  createVenueSchema,
  updateVenueSchema,
  picnicVenueSchema,
} from '@/modules/picnics/validations'

describe('Venue Management Validations', () => {
  describe('createVenueSchema', () => {
    it('accepts valid venue data', () => {
      const result = createVenueSchema.safeParse({
        name: 'Central Park',
        address: '123 Main St',
        lat: 40.785091,
        lng: -73.968285,
        capacity: 100,
        amenities: ['parking', 'restrooms', 'playground'],
        contact_name: 'John Doe',
        contact_phone: '555-1234',
        contact_email: 'park@example.com',
        pricing_info: { daily_rate: 50000 },
      })
      expect(result.success).toBe(true)
    })

    it('rejects missing required fields', () => {
      const result = createVenueSchema.safeParse({})
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.length).toBeGreaterThan(0)
      }
    })

    it('rejects invalid capacity', () => {
      const result = createVenueSchema.safeParse({
        name: 'Test',
        address: '123 Main',
        capacity: -5,
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid lat/lng', () => {
      const result = createVenueSchema.safeParse({
        name: 'Test',
        address: '123 Main',
        lat: 100, // invalid latitude
        lng: -73.968285,
      })
      expect(result.success).toBe(false)
    })

    it('accepts optional fields as undefined', () => {
      const result = createVenueSchema.safeParse({
        name: 'Minimal Park',
        address: '456 Oak Ave',
        capacity: 50,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('updateVenueSchema', () => {
    it('accepts partial updates', () => {
      const result = updateVenueSchema.safeParse({
        name: 'Updated Name',
      })
      expect(result.success).toBe(true)
    })

    it('does not require id field', () => {
      const result = updateVenueSchema.safeParse({ name: 'Test' })
      expect(result.success).toBe(true)
    })

    it('accepts all fields as optional', () => {
      const result = updateVenueSchema.safeParse({
        capacity: 200,
        amenities: ['wifi'],
        is_active: false,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('picnicVenueSchema', () => {
    it('accepts valid picnic venue data', () => {
      const result = picnicVenueSchema.safeParse({
        picnic_id: '123e4567-e89b-12d3-a456-426614174000',
        venue_id: '123e4567-e89b-12d3-a456-426614174001',
        is_primary: true,
      })
      expect(result.success).toBe(true)
    })

    it('rejects missing required fields', () => {
      const result = picnicVenueSchema.safeParse({})
      expect(result.success).toBe(false)
    })
  })
})