import { expect, test, type Page } from '@playwright/test'
import { STORAGE_KEY } from '../src/lib/constants'
import { THEME_STORAGE_KEY } from '../src/app/theme'
import { createSeedSnapshot } from '../src/services/mock/seed'

async function seedTables(page: Page) {
  await page.addInitScript(
    ({ key, snapshot }) => {
      localStorage.setItem(key, JSON.stringify(snapshot))
    },
    { key: STORAGE_KEY, snapshot: createSeedSnapshot() },
  )
}

async function useTheme(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript(
    ({ key, value }) => {
      localStorage.setItem(key, value)
    },
    { key: THEME_STORAGE_KEY, value: theme },
  )
}

test('closes bot panels with Escape and restores focus', async ({ page }) => {
  await seedTables(page)
  await page.goto('/tables/table_newsletter')
  await expect(page.getByRole('heading', { name: 'Newsletter' })).toBeVisible()

  const add = page.getByRole('button', { name: 'Add a bot' })
  await add.click()
  await expect(page.getByRole('heading', { name: 'Add a bot' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Add a bot' })).toHaveCount(0)
  await expect(add).toBeFocused()

  await add.click()
  await page.getByRole('button', { name: 'Create a new bot' }).click()
  await expect(page.getByRole('heading', { name: 'New bot' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'New bot' })).toHaveCount(0)
  await expect(add).toBeFocused()

  await page.getByRole('button', { name: 'Wren' }).click()
  await page.getByRole('menuitem', { name: 'Edit' }).click()
  await expect(page.getByRole('heading', { name: 'Edit Wren' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Edit Wren' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Wren' })).toBeFocused()

  await page.getByRole('button', { name: 'Wren' }).click()
  await page.getByRole('menuitem', { name: 'Replace' }).click()
  await expect(page.getByRole('heading', { name: 'Replace Wren' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Replace Wren' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Wren' })).toBeFocused()
})

test('returns focus to the table menu after keyboard rename and delete', async ({
  page,
}) => {
  await seedTables(page)
  await page.goto('/tables/table_newsletter')
  await expect(page.getByRole('heading', { name: 'Newsletter' })).toBeVisible()
  const menu = page.getByRole('button', { name: 'Table menu' })

  await menu.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Rename table' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(menu).toBeFocused()

  await menu.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(menu).toBeFocused()
})

test('stops a live discussion when every bot is removed', async ({ page }) => {
  await page.goto('/tables/new')
  await page
    .getByLabel('What do you need help with?')
    .fill('We launch in 6 weeks with $2,000. Where do I start?')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByRole('main').getByText(/bots discussing/)).toBeVisible({
    timeout: 12_000,
  })

  for (const name of ['Maya', 'Theo', 'Iris']) {
    await page.getByRole('button', { name }).click()
    await page.getByRole('menuitem', { name: 'Remove from table' }).click()
  }

  await expect(page.getByText('No bots left at this table.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add a bot' }).last()).toBeVisible()
  await expect(page.getByRole('main').getByText('Discussion stopped')).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Which launch page should we plan for?' }),
  ).toHaveCount(0)
  await page.waitForTimeout(7_000)
  await expect(
    page.getByRole('heading', { name: 'Which launch page should we plan for?' }),
  ).toHaveCount(0)

  await page.getByRole('button', { name: 'Add a bot' }).last().click()
  await page.getByRole('button', { name: /Maya/ }).click()
  await expect(page.getByRole('button', { name: 'Maya' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
})

test('uses muted placeholders and ask-only names in both themes', async ({ page }) => {
  await useTheme(page, 'light')
  await page.goto('/')
  const firstRun = page.getByLabel('What do you need help with?')
  await expect(firstRun).toBeVisible()
  const firstPlaceholder = await firstRun.evaluate((node) => {
    const style = getComputedStyle(node, '::placeholder')
    return { color: style.color, background: getComputedStyle(node).backgroundColor }
  })
  expect(firstPlaceholder.color).toBe('rgb(102, 102, 95)')

  await seedTables(page)
  await page.goto('/tables')
  await page.getByRole('button', { name: 'Search tables' }).click()
  const search = page.getByRole('searchbox', { name: 'Search tables' })
  const searchPlaceholder = await search.evaluate(
    (node) => getComputedStyle(node, '::placeholder').color,
  )
  expect(searchPlaceholder).toBe('rgb(102, 102, 95)')

  await page.goto('/tables/table_newsletter')
  await page.getByRole('button', { name: 'Wren' }).click()
  await page.getByRole('menuitem', { name: 'Ask only Wren' }).click()
  const theoName = page.getByRole('button', { name: 'Theo' }).locator('span').last()
  await expect(theoName).toHaveCSS('color', 'rgb(102, 102, 95)')
  await expect(page.getByRole('button', { name: 'Theo' })).not.toHaveCSS(
    'opacity',
    '0.4',
  )

  await useTheme(page, 'dark')
  await page.goto('/tables/table_newsletter')
  await page.getByRole('button', { name: 'Wren' }).click()
  await page.getByRole('menuitem', { name: 'Ask only Wren' }).click()
  await expect(
    page.getByRole('button', { name: 'Theo' }).locator('span').last(),
  ).toHaveCSS('color', 'rgb(163, 163, 154)')
})

test('matches mobile status screens at 375px and keeps desktop 404 actions', async ({
  page,
}) => {
  await seedTables(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/tables/nope')
  await expect(
    page.getByRole('heading', { name: 'This table isn’t here' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to tables' }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'New table' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open Product launch' })).toHaveCount(0)

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/tables/nope')
  const missing = page.getByRole('main')
  await expect(missing.getByRole('link', { name: 'Open Product launch' })).toBeVisible()
  await expect(missing.getByRole('link', { name: 'New table' })).toHaveCount(0)
  await expect(missing.getByRole('link', { name: 'Back to tables' })).toHaveCount(0)
})
