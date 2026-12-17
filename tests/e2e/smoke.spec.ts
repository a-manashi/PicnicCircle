import { test, expect } from '@playwright/test'

test.describe('Picnic Circle smoke', () => {
  test('home page responds', async ({ page }) => {
    const response = await page.goto('/')
    expect(response, 'home response missing').toBeTruthy()
    expect(response!.status()).toBeLessThan(500)
    await expect(page.locator('body')).toBeVisible()
  })

  test('signin page is reachable', async ({ page }) => {
    // Route group (auth) serves /signin (not /auth/signin).
    const response = await page.goto('/signin')
    expect(response, 'signin response missing').toBeTruthy()
    expect(response!.status()).toBeLessThan(500)
    await expect(page.locator('body')).toBeVisible()
  })
})
