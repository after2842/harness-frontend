import { expect, test } from '@playwright/test'

test('opens the first-run screen and can reach tables', async ({ page }) => {
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'What do you need help with?' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Plan my launch' }).click()
  await expect(page.getByLabel('What do you need help with?')).toHaveValue(
    'We launch in 6 weeks with $2,000. Where do I start?',
  )
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(
    page.getByRole('heading', { name: /Product launch|We launch/ }),
  ).toBeVisible()
})
