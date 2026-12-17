import { test, expect } from '@playwright/test'
import { checkControls } from './layout.mjs'

test.beforeEach(({ page }) => {
  page.on('console', message => {
    if (message.type() === 'error') throw new Error('Unexpected browser console error on the demo site')
  })
})

const navigation = page => page.getByRole('navigation', { name: 'Main navigation' })
const cards = page => page.locator('.event-card')

test('directory combines search and category and can recover from no results', async ({ page }) => {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/#events')
  await expect(page.locator('.directory')).not.toContainText(/demo|sample|fictional|example/i)
  await expect(cards(page)).toHaveCount(6)
  await page.getByLabel('Search activities').fill('coastal')
  await expect(cards(page)).toHaveCount(1)
  await page.getByLabel('Activity type').selectOption('Tree planting')
  await expect(cards(page)).toHaveCount(0)
  await expect(page.getByText('No activities found.')).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(cards(page)).toHaveCount(6)
  expect(errors).toEqual([])
})

for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
  test('decorative landscape loads at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const artwork = page.locator('.hero-art')
    await expect(artwork).toHaveAttribute('alt', '')
    await expect(artwork).toHaveAttribute('src', '/images/eclean-hero-landscape.webp')
    expect(await artwork.evaluate(async img => {
      await img.decode()
      return [img.naturalWidth, img.naturalHeight]
    })).toEqual([1672, 941])
    await expect(artwork).toBeVisible()
  })

  test('public navigation, details and forms fit at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const [hash, heading] of [['', 'Cleaner communities'], ['events', 'Explore activities'],
      ['activity/saray-shoreline', 'Coastal cleanup'], ['organizers', 'Host an activity'], ['signup', 'Community workspace']]) {
      await page.goto('/#' + hash)
      await expect(page.locator('h1')).toContainText(heading)
      await page.evaluate(() => document.fonts.ready)
      if (!hash) await expect(cards(page)).toHaveCount(6)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(overflow, hash).toBeLessThanOrEqual(1)
      await checkControls(page, hash + ' ' + width)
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
  await expect(page).toHaveURL(/#activity\/tibanga-trees$/)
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
  await expect(cards(page)).toHaveCount(6)
})

test('an unavailable activity reveals no private details', async ({ page }) => {
  await page.goto('/#activity/missing')
  await expect(page.getByRole('heading', { name: 'Activity unavailable' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Register for event' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Back to activities' }).click()
  await expect(cards(page)).toHaveCount(6)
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
  await expect(cards(page)).toHaveCount(6)
  await expect(navigation(page)).toBeHidden()
})

test('Public controls work with larger text and reduced motion', async ({page}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({width: 390, height: 844})
  await page.goto('/')
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
  const tree = page.getByRole('button', {name:'Tree planting'})
  await tree.click()
  await expect(tree).toHaveAttribute('aria-pressed','true')
  await expect(cards(page)).toHaveCount(1)
  await checkControls(page,'200% public text')
  await page.getByRole('link', {name:/View details/}).click()
  await expect(page.locator('h1')).toContainText('Community tree planting')
  await expect(page.getByText('Safety on site')).toBeVisible()
  await expect(page.locator('.registration-card')).toContainText('Registration is unavailable')
  await checkControls(page,'200% details text')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  await expect(page.locator('.back-link')).toHaveCSS('transition-duration', '0s')
})

test('Empty search recovery returns all examples and keeps keyboard focus useful', async ({page}) => {
  await page.goto('/#events')
  await page.getByLabel('Search activities').fill('no-match-'.repeat(18))
  await expect(cards(page)).toHaveCount(0)
  await page.getByRole('button',{name:'Show upcoming activities'}).click()
  await expect(cards(page)).toHaveCount(6)
  await expect(page.getByLabel('Search activities')).toBeFocused()
})

test('Home actions reach the directory and the protected host workflow by keyboard', async ({ page }) => {
  await page.goto('/')
  const hero = page.getByRole('region', { name: 'Welcome to eClean' })
  const explore = hero.getByRole('link', { name: 'Explore activities' })
  const host = hero.getByRole('link', { name: 'Host an activity' })
  await explore.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#events$/)
  await expect(cards(page)).toHaveCount(6)
  await page.goBack()
  await explore.focus()
  await page.keyboard.press('Tab')
  await expect(host).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#event-create$/)
  await expect(page.getByRole('heading', { name: 'Community workspace' })).toBeVisible()
})

test('a late mobile landscape failure keeps the controls and directory in place', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // Hold the response until the first layout, then simulate undecodable bytes.
  const pending = Promise.withResolvers()
  await page.route('**/images/eclean-hero-landscape.webp', route => pending.resolve(route))
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const route = await pending.promise
  await expect(cards(page)).toHaveCount(6)
  await page.evaluate(() => document.fonts.ready)
  const positions = () => page.locator('.hero h1, .hero-actions a, .directory')
    .evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top))
  const before = await positions()
  expect(before).toHaveLength(4)
  await route.fulfill({ contentType: 'image/webp', body: '' })
  await expect(page.locator('.hero-art')).toBeHidden()
  expect(await positions()).toEqual(before)
  await page.locator('.hero').getByRole('link', { name: 'Explore activities' }).click()
  await expect(page.getByLabel('Search activities')).toBeVisible()
})
