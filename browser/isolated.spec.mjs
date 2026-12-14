import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// The browser uses the production HTTPS-only client. Route only the dummy origin
// to loopback. GoTrue signs sessions and PostgREST runs all application queries
// as anon or authenticated, including PostgreSQL grants, RLS and triggers.
async function localGateway(route) {
  const request = route.request()
  const {pathname, search} = new URL(request.url())
  const port = pathname.startsWith('/auth/v1/') ? 55487
    : pathname.startsWith('/rest/v1/') ? 55488 : null
  if (!port) return route.abort()
  const headers = request.headers()
  delete headers.host
  delete headers.apikey
  if (headers.authorization === 'Bearer sb_publishable_local_qa') delete headers.authorization
  const path = pathname.replace(/^\/(auth|rest)\/v1\//, '/')
  const response = await route.fetch({
    url: 'http://127.0.0.1:' + port + path + search, headers, maxRedirects: 0
  })
  await route.fulfill({response})
}

const entry = (page, title) => page.getByRole('article').filter({has: page.getByRole('heading', {name:title, exact:true})})
const button = (view, name) => view.getByRole('button', {name, exact:true})
const section = (page, name) => page.goto('/#' + name)
const widths = [320, 375, 390, 430, 768, 1024, 1280, 1440]

async function layouts(page, name) {
  const original = page.viewportSize()
  await page.evaluate(() => document.fonts.ready)
  for (const width of widths) {
    await page.setViewportSize({width, height:900})
    const overflow = await page.evaluate(() => {
      // Keep sticky navigation in its normal position in full-page screenshots.
      window.scrollTo(0, 0)
      return document.documentElement.scrollWidth - innerWidth
    })
    expect.soft(overflow, name + ' overflows at ' + width).toBeLessThanOrEqual(1)
    if ([320, 768, 1280].includes(width))
      await page.screenshot({path:'browser-results/' + name + '-' + width + '.png', fullPage:true})
  }
  await page.setViewportSize(original)
}

async function signIn(page, role) {
  await section(page, 'account')
  const password = role === 'admin' ? process.env.ECLEAN_QA_ADMIN_PASSWORD : process.env.ECLEAN_QA_PASSWORD
  await page.getByLabel('Email', {exact:true}).fill(role + '@example.com')
  // Suppress password values in Playwright's locator action logs and reports.
  await page.locator('input[name=password]').evaluate((input, value) => { input.value = value }, password)
  await button(page, 'Sign in').click()
  await expect(page.getByRole('navigation', {name:'Workspace navigation'})).toBeVisible()
}

async function profile(page, name) {
  await section(page, 'profile-workspace')
  await page.getByLabel('Display name').fill(name)
  await button(page, 'Save profile').click()
  await expect(page.getByText(/Profile saved/i)).toBeVisible()
}

const individual = 'Demonstration waterfront cleanup'
const organization = 'Demonstration community association'
const hosted = 'Demonstration neighborhood cleanup'
const past = 'Demonstration park cleanup'
const date = days => new Date(Date.now() + days * 86400000).toISOString().slice(0,10)
const pages = {}
const errors = []

test.describe.configure({mode:'serial'})
test.beforeAll(async ({browser, baseURL}) => {
  for (const role of ['host','admin','organizer','volunteer','guest']) {
    const page = await browser.newPage({baseURL, timezoneId:'America/Los_Angeles'})
    page.setDefaultTimeout(8000)
    page.on('pageerror', error => errors.push(error.name))
    page.on('dialog', dialog => dialog.accept())
    // Keep the entire run local even if the developer has unrelated .env files.
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin === 'https://eclean.invalid') return localGateway(route)
      if (url.origin === baseURL || url.protocol === 'blob:') return route.continue()
      return route.abort()
    })
    pages[role] = page
  }
})

test.afterAll(async () => {
  await Promise.all(Object.values(pages).map(page => page.close()))
  expect(errors).toEqual([])
})

test('isolated authentication and profiles', async () => {
  const {host, admin, volunteer, organizer, guest} = pages
  await section(guest, 'account')
  const email = guest.getByLabel('Email', {exact:true})
  await email.fill('unknown@example.com')
  await email.press('Tab')
  const password = guest.locator('input[name=password]')
  await expect(password).toBeFocused()
  await password.evaluate(input => { input.value = crypto.randomUUID() })
  await password.press('Enter')
  await expect(guest.getByRole('alert')).toContainText('Check your email and password')
  await password.clear()
  await layouts(guest,'sign-in')
  await signIn(host, 'host')
  await profile(host, 'Demo host')
  await signIn(admin, 'admin')
  await signIn(volunteer, 'volunteer')
  await profile(volunteer, 'Demo volunteer')
  await signIn(organizer, 'organizer')
})

async function create(page, title, org, planting = false) {
  await section(page, 'event-create')
  const form = page.locator('.event-create-form')
  if (org) {
    await form.locator('[name=host_type]').selectOption('organization')
    await form.locator('[name=org]').selectOption({label:org})
  }
  const values = {
    title, description:'Fictional demonstration of a volunteer-led cleanup.',
    location:'Example community garden', start:date(10) + 'T09:00', end:date(10) + 'T11:00',
    capacity:'1', supplies:'Gloves provided. Bring water.',
    participant_instructions:'Meet at the public gate.', eligibility:'Adults only.',
    contact:'Community desk', access:'Step-free registration at the desk.',
    first_aid:'Trained supervisor at the desk.', safety_plan:'Stay on the marked path.',
    waste_handover_plan:'Sorted bags go to the recovery center.'
  }
  if (planting) {
    await form.locator('[name=category]').selectOption('Tree planting')
    values.description = 'Fictional demonstration of a community planting activity.'
    values.waste_handover_plan = 'Water seedlings weekly. Take spare pots home.'
    await expect(form.getByText(/seedling care/)).toBeVisible()
    await expect(form.getByText(/confirmed a responsible collection service/)).toHaveCount(0)
  }
  for (const [field,value] of Object.entries(values)) await form.locator('[name=' + field + ']').fill(value)
  if (title === individual) {
    await form.locator('[name=permission]').check()
    await page.reload()
    await expect(form.locator('[name=title]')).toHaveValue(title)
    await expect(form.locator('[name=permission]')).not.toBeChecked()
    await layouts(page,'create')
  }
  for (const box of await form.getByRole('checkbox').all()) await box.check()
  await button(form,'Submit event for review').click()
  await expect(entry(page,title)).toContainText(/pending|awaiting review/i)
}

async function review(page, type, title, screenshot=false) {
  if (page.url().endsWith('#admin-workspace')) await page.reload()
  else await section(page, 'admin-workspace')
  const panel = page.locator('#admin-workspace')
  await panel.getByRole('button',{name:new RegExp('^' + type)}).click()
  const item = entry(page,title)
  await expect(item).toBeVisible()
  if (screenshot) {
    await expect(item).toContainText('Stay on the marked path.')
    await layouts(page,'review')
    await button(item, 'Reject').click()
    await expect(item.getByRole('alert')).toContainText('reason for rejection')
    await expect(item.locator('[name=note]')).toBeFocused()
  }
  await button(item,'Approve').click()
  await expect(panel.getByRole('status').filter({hasText: title + ' was approved.'})).toBeVisible()
  await expect(item).toHaveCount(0)
  await expect(panel.getByRole('alert')).toHaveCount(0)
}

async function join(page, title) {
  await section(page,'events')
  await entry(page,title).getByRole('link',{name:/View details/i}).click()
  if (title === individual) {
    await expect(page.getByText(/Stay on the marked path/).first()).toBeAttached()
    await layouts(page, 'details')
  }
  await button(page, 'Register for event').click()
  await expect(page.getByText(/Registration confirmed/i)).toBeVisible()
}

async function participants(page, title) {
  await section(page,'event-workspace')
  await page.reload()
  const event = entry(page,title)
  await event.locator('summary').filter({hasText:'Participants and announcements'}).click()
  await expect(event).toContainText('Demo volunteer')
  return event
}

test('A · individual event stays private until approval, then accepts a volunteer', async () => {
  const {host, admin, guest, volunteer} = pages
  await create(host, individual)
  await section(guest,'events')
  await expect(guest.getByText(/No .*activities/i).first()).toBeVisible()
  await expect(entry(guest, individual)).toHaveCount(0)
  await review(admin,'Events',individual,true)
  await guest.reload()
  await expect(entry(guest, individual)).toBeVisible()
  await expect(entry(guest, individual)).toContainText(/9:00\s*AM/i)
  await layouts(guest, 'directory')
  await join(volunteer, individual)
  await volunteer.reload()
  await expect(volunteer.getByText('You are registered.')).toBeVisible()
  await expect(button(volunteer, 'Register for event')).toHaveCount(0)
  const event = await participants(host, individual)
  await expect(event).toContainText('1 / 1 registered')
  await event.getByLabel('Search volunteers').fill('not-on-roster')
  await expect(event.getByText('No matching volunteers.')).toBeVisible()
  await event.getByLabel('Search volunteers').clear()
  const downloading = host.waitForEvent('download')
  await event.getByRole('button', {name:/Download participant CSV/}).click()
  const download = await downloading
  expect(await readFile(await download.path(), 'utf8')).toContain('"Demo volunteer","registered"')
  await download.delete()
  await event.locator('textarea[name=message]').fill('Bring a water bottle.')
  await button(event,'Publish announcement').click()
  await expect(event).toContainText('Announcement published.')
  await layouts(host,'participants')
  await section(volunteer,'participation')
  await expect(entry(volunteer,individual)).toContainText('Bring a water bottle.')
  await layouts(volunteer,'registrations')
})

test('B · approved organization delegates hosting and accepts a nonmember', async () => {
  const {host, admin, organizer, volunteer} = pages
  await section(organizer,'profile-workspace')
  const id = await organizer.locator('#profile-workspace code').innerText()
  await section(host,'organizations-workspace')
  await host.getByLabel('Organization name').fill(organization)
  await host.getByLabel('Description').fill('A fictional neighborhood association.')
  await button(host,'Submit for review').click()
  await expect(entry(host,organization)).toContainText(/pending/i)
  await review(admin,'Organizations',organization)
  await host.reload()
  const org = entry(host,organization)
  await org.locator('input[name=member]').fill(id)
  await org.locator('select[name=role]').selectOption('organizer')
  await button(org, 'Add member').click()
  await expect(org.locator('input[name=consent]')).toBeFocused()
  await org.locator('input[name=consent]').check()
  await button(org,'Add member').click()
  await expect(org).toContainText(id)
  await layouts(host,'organizations')
  await create(organizer, hosted, organization)
  await review(admin,'Events',hosted)
  await join(volunteer, hosted)
  await participants(organizer,hosted)
})

test('C · withdrawal, renewed review, cancellation, attendance and certificate', async () => {
  const {host, admin, guest, volunteer} = pages
  await section(volunteer,'participation')
  await button(entry(volunteer, hosted),'Withdraw registration').click()
  await volunteer.getByLabel('Registration status').selectOption('Withdrawn')
  await expect(entry(volunteer,hosted)).toContainText('Withdrawn')
  await section(host,'event-workspace')
  const item = entry(host, individual)
  await item.locator('summary').filter({hasText:/Reschedule/}).click()
  await item.locator('[name=start]').fill(date(15) + 'T10:00')
  await item.locator('[name=end]').fill(date(15) + 'T12:00')
  await button(item,'Submit new schedule').click()
  await expect(item).toContainText(/pending|awaiting review/i)
  await guest.reload()
  await expect(entry(guest,hosted)).toBeVisible()
  await expect(entry(guest,individual)).toHaveCount(0)
  await volunteer.reload()
  await expect(entry(volunteer,individual)).toContainText('awaiting review')
  await review(admin,'Events',individual)
  await host.reload()
  await expect(item).toContainText(/approved/i)
  await button(item,'Cancel event').click()
  await expect(item).toContainText(/canceled/i)
  await volunteer.reload()
  await expect(entry(volunteer,individual)).toContainText('Do not attend')
  const ended = entry(host,past)
  await ended.locator('summary').filter({hasText:/Attendance and event completion/i}).click()
  await expect(button(ended,'Complete event')).toBeDisabled()
  await ended.locator('[name=minutes]').fill('90')
  await button(ended,'Save attendance').click()
  await expect(button(ended,'Complete event')).toBeEnabled()
  const downloading = host.waitForEvent('download')
  await button(ended,'Download attendance CSV').click()
  const attendance = await downloading
  expect(await readFile(await attendance.path(), 'utf8')).toContain('"Demo volunteer","registered","present","90"')
  await attendance.delete()
  await ended.locator('textarea[name=summary]').fill('Sorted six bags of recyclable material.')
  await ended.locator('[name=before]').fill('https://example.com/demo-before.jpg')
  await button(ended,'Complete event').click()
  await expect(ended.getByRole('alert')).toContainText('Confirm permission')
  await ended.locator('[name=consent]').check()
  await ended.locator('[name=certificates]').check()
  await button(ended,'Complete event').click()
  await expect(ended).toContainText(/completed/i)
  await volunteer.reload()
  const record = entry(volunteer,past)
  await expect(record).toContainText('Certificate of Participation')
  await record.locator('summary').filter({hasText:/Event outcomes/}).click()
  await expect(record.getByText('Sorted six bags of recyclable material.')).toBeVisible()
  await expect(record.getByRole('link',{name:/Before activity photo/})).toHaveAttribute('href','https://example.com/demo-before.jpg')
  await expect(record).toContainText('1h 30m')
  await layouts(volunteer, 'certificate')
})

test('D · unrelated account cannot open administration or another host’s event list', async () => {
  const {volunteer} = pages
  await section(volunteer,'admin-workspace')
  await expect(volunteer.locator('#workspace-overview')).toBeVisible()
  await expect(volunteer.locator('#admin-workspace')).toHaveCount(0)
  await section(volunteer,'event-workspace')
  await expect(volunteer.getByText(/No events yet/i)).toBeVisible()
  await expect(entry(volunteer,hosted)).toHaveCount(0)
})

test('E · a suggestion is reviewed before publication and stays separate from events', async () => {
  const {volunteer, admin, host} = pages
  const location = 'Demonstration public gardens'
  await section(volunteer,'location-suggestions')
  await volunteer.getByLabel('Public location').fill(location)
  await volunteer.getByLabel('Why this location?').fill('Discarded wrappers next to the marked entrance.')
  await button(volunteer,'Submit suggestion').click()
  await expect(entry(volunteer,location)).toContainText('pending')
  await layouts(volunteer,'suggestions')
  await section(host,'location-suggestions')
  await expect(host.getByText('No approved locations on this page.')).toBeVisible()
  await review(admin,'Location suggestions',location)
  await host.reload()
  await expect(entry(host,location)).toContainText('approved')
  await section(host,'events')
  await expect(entry(host,hosted)).toBeVisible()
  await expect(entry(host,location)).toHaveCount(0)
  await section(host,'account')
  await expect(host.getByText('Welcome, Demo host')).toBeVisible()
  await layouts(host,'overview')
  await section(host,'profile-workspace')
  await expect(host.getByLabel('Display name')).toHaveValue('Demo host')
  await layouts(host,'profile')
  await button(host, 'Sign out').click()
  await expect(button(host, 'Sign in')).toBeVisible()
  await host.reload()
  await expect(button(host, 'Sign in')).toBeVisible()
})

test('E · signup continues to the selected event, then prompts for a profile', async () => {
  const {guest} = pages
  await section(guest, 'events')
  await entry(guest,hosted).getByRole('link',{name:/View details/i}).click()
  await guest.getByRole('link', {name:'Sign in to register'}).click()
  await guest.getByRole('link', {name:/New to eClean/}).click()
  await guest.getByLabel('Email', {exact:true}).fill('newcomer@example.com')
  await layouts(guest, 'signup')
  await guest.locator('input[name=password]').evaluate(input => { input.value = crypto.randomUUID() })
  await button(guest,'Create account').click()
  await guest.getByRole('link',{name:/display name to register/i}).click()
  await guest.getByLabel('Display name').fill('Demo newcomer')
  await button(guest,'Save profile').click()
  await button(guest, 'Register for event').click()
  await expect(guest.getByText('Registration confirmed.')).toBeVisible()
})

test('D · the final place cannot be claimed twice and role removal ends management', async () => {
  const {volunteer, organizer, host} = pages
  await section(volunteer,'events')
  await entry(volunteer,hosted).getByRole('link',{name:/View details/i}).click()
  await button(volunteer, 'Register for event').click()
  await expect(volunteer.getByText('This activity is full.')).toBeVisible()
  await section(organizer,'organizations-workspace')
  await button(entry(organizer, organization),'Leave organization').click()
  await expect(organizer.getByText('You left the organization.')).toBeVisible()
  await section(organizer,'event-workspace')
  await expect(organizer.getByText('No events yet')).toBeVisible()
  await section(host,'admin-workspace')
  await expect(button(host,'Sign in')).toBeVisible()
  await expect(host.locator('#admin-workspace')).toHaveCount(0)
})

test('D · an administrator must defer their own event to another reviewer', async () => {
  const {admin} = pages
  const title = 'Demonstration seedling care'
  await create(admin, title, null, true)
  await section(admin,'admin-workspace')
  await admin.getByRole('button',{name:/^Events/}).click()
  const item = entry(admin,title)
  await expect(item).toContainText('Another administrator must review it.')
  await expect(item).toContainText('Safe tool use, seedling care')
  await expect(button(item,'Approve')).toHaveCount(0)
  await expect(button(item,'Reject')).toHaveCount(0)
})

test('E · directory loading, simulated request failure and successful retry', async () => {
  const {host} = pages
  let release
  const gate = new Promise(resolve => { release = resolve })
  await host.route('https://eclean.invalid/rest/v1/events?*', async route => {
    await gate
    await route.fulfill({status: 403, json: {message:'Simulated network denial'}})
  }, {times:1})
  await section(host, 'events')
  try {
    await expect(host.getByText(/Loading activities/)).toBeVisible()
  } finally { release() }
  await expect(host.getByRole('alert')).toContainText('could not load published activities')
  await button(host,'Retry').click()
  await expect(entry(host,hosted)).toBeVisible()
  await expect(host.getByRole('alert')).toHaveCount(0)
})
