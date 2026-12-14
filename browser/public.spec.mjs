import { test, expect } from '@playwright/test'

const navigation = page => page.getByRole('navigation', { name: 'Main navigation' })
const cards = page => page.locator('.event-card')

test('directory combines search and category and can recover from no results', async ({ page }) => {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/#events')
  await expect(page.getByLabel('Prototype notice')).toContainText('fictional')
  await expect(cards(page)).toHaveCount(3)
  await page.getByLabel('Search activities').fill('coastal')
  await expect(cards(page)).toHaveCount(1)
  await page.getByLabel('Activity type').selectOption('Tree planting')
  await expect(cards(page)).toHaveCount(0)
  await expect(page.getByText('No activities found.')).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(cards(page)).toHaveCount(3)
  expect(errors).toEqual([])
})

for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440]) {
  test('public navigation, details and forms fit at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const [hash, heading] of [['', 'Cleaner communities'], ['events', 'Explore activities'],
      ['activity/demo-coast', 'Coastal cleanup'], ['organizers', 'Host an activity'], ['signup', 'Community workspace']]) {
      await page.goto('/#' + hash)
      await expect(page.locator('h1')).toContainText(heading)
      await page.evaluate(() => document.fonts.ready)
      if (!hash) {
        await expect(cards(page)).toHaveCount(3)
        expect(await page.locator('.hero-art').evaluate(async img => { await img.decode(); return img.naturalWidth })).toBeGreaterThan(0)
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(overflow, hash).toBeLessThanOrEqual(1)
      if (!hash || [320, 768, 1280].includes(width)) {
        const name = hash === 'signup' ? 'public-signup' : hash.split('/')[0] || 'public'
        await page.screenshot({ path: 'browser-results/' + name + '-' + width + '.png', fullPage: true })
      }
    }
  })
}

test('keyboard skip link moves to the current content', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  await expect(page).toHaveURL(/#main$/)
})

test('category shortcuts and search survive details and workspace navigation', async ({ page }) => {
  await page.goto('/')
  const tree = page.getByRole('button', { name: 'Tree planting' })
  await tree.click()
  await expect(tree).toHaveAttribute('aria-pressed', 'true')
  await expect(cards(page)).toHaveCount(1)
  await page.getByLabel('Search activities').fill('Iligan')
  await cards(page).getByRole('link', { name: /View details/ }).click()
  await expect(page).toHaveURL(/#activity\/demo-trees$/)
  await expect(page.getByText('Safety on site')).toBeVisible()
  await page.getByText(/Safety plan and materials/).click()
  await expect(page.getByText(/Return unused seedlings/)).toBeVisible()
  await expect(page.getByText(/Registration is unavailable/)).toBeVisible()
  await page.getByRole('link', { name: 'Back to activities' }).click()
  await expect(page.getByLabel('Activity type')).toHaveValue('Tree planting')
  await navigation(page).getByRole('link', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Community workspace' })).toBeVisible()
  await expect(cards(page)).toHaveCount(0)
  await page.goBack()
  await expect(page.getByLabel('Search activities')).toHaveValue('Iligan')
  await expect(cards(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(cards(page)).toHaveCount(3)
})

test('an unavailable activity reveals no private details', async ({ page }) => {
  await page.goto('/#activity/missing')
  await expect(page.getByRole('heading', { name: 'Activity unavailable' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Register for event' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Back to activities' }).click()
  await expect(cards(page)).toHaveCount(3)
})

test('direct workspace link, mobile disclosure and Escape focus return', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/#event-workspace')
  await expect(page.getByRole('heading', { name: 'Community workspace' })).toBeVisible()
  const menu = page.getByRole('button', { name: 'Menu' })
  await menu.click()
  await page.keyboard.press('Tab')
  await expect(navigation(page).getByRole('link', { name: 'Home' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await expect(navigation(page)).toBeHidden()
  await menu.click()
  await navigation(page).getByRole('link', { name: 'Explore activities' }).click()
  await expect(cards(page)).toHaveCount(3)
  await expect(navigation(page)).toBeHidden()
})
