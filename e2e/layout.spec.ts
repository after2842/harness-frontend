import { expect, test } from '@playwright/test'
import { STORAGE_KEY } from '../src/lib/constants'
import { createSeedSnapshot } from '../src/services/mock/seed'

const SHOTS = [
  { name: '375', width: 375, height: 812 },
  { name: '466', width: 466, height: 678 },
  { name: '890', width: 890, height: 626 },
  { name: '1440', width: 1440, height: 900 },
] as const

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ({ key, snapshot }) => {
      localStorage.setItem(key, JSON.stringify(snapshot))
    },
    { key: STORAGE_KEY, snapshot: createSeedSnapshot() },
  )
})

test('keeps one conversation tree when the layout widens from cover to open', async ({
  page,
}) => {
  await page.setViewportSize({ width: 466, height: 678 })
  await page.goto('/tables/table_launch')
  const conversation = page.locator('[data-conversation]')
  await expect(conversation).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to tables' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Tables' })).toBeHidden()
  const mountId = await conversation.getAttribute('data-mount-id')
  expect(mountId).toBeTruthy()

  await page.setViewportSize({ width: 890, height: 626 })
  await expect(page.getByRole('navigation', { name: 'Tables' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to tables' })).toBeHidden()
  await expect(conversation).toHaveAttribute('data-mount-id', mountId!)
  await expect(conversation).toBeVisible()
})

test('captures table layout screenshots', async ({ page }, testInfo) => {
  for (const shot of SHOTS) {
    await page.setViewportSize({ width: shot.width, height: shot.height })
    await page.goto('/tables/table_launch')
    await expect(page.getByRole('heading', { name: 'Product launch' })).toBeVisible()
    await page.screenshot({
      path: testInfo.outputPath(`layout_${shot.name}.png`),
      fullPage: false,
    })
  }
})
