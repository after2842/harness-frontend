import { expect, test } from '@playwright/test'

test('opens the first-run screen and can reach tables', async ({ page }) => {
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'What do you need help with?' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Tables' }).click()
  await expect(page.getByText('Product launch')).toBeVisible()
  await expect(page.getByRole('link', { name: '+ New table' })).toBeVisible()
  await page.getByPlaceholder('Search tables').fill('Newsletter')
  await expect(page.getByText('Newsletter')).toBeVisible()
  await expect(page.getByText('Hiring')).toHaveCount(0)
})
