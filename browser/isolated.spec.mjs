import { test, expect } from '@playwright/test'
import { checkControls } from './layout.mjs'
import { readFile } from 'node:fs/promises'

// The browser uses the production HTTPS-only client. Route only the dummy origin
// to loopback. GoTrue signs sessions and PostgREST runs all application queries
// as anon or authenticated, including PostgreSQL grants, RLS and triggers.
async function localGateway(route) {
  const request = route.request()
  const {pathname, search} = new URL(request.url())
  // This isolated gateway has no Storage server. The baseline fixtures have
  // no photo drafts. Dedicated site upload tests override this list response.
  // Hosting documents always go through real PostgREST and PostgreSQL.
  if (request.method() === 'POST' && /^\/storage\/v1\/object\/list\/eclean-(event|location)-evidence$/.test(pathname)) {
    return route.fulfill({json:[]})
  }
  const port = pathname.startsWith('/auth/v1/') ? 55487
    : pathname.startsWith('/rest/v1/') ? 55488 : null
  if (!port) return route.abort()
  const headers = request.headers()
  delete headers.host
  delete headers.apikey
  if (headers.authorization === 'Bearer sb_publishable_local_qa') delete headers.authorization
  const path = pathname.replace(/^\/(auth|rest)\/v1\//, '/')
  try {
    const response = await route.fetch({
      url: 'http://127.0.0.1:' + port + path + search, headers, maxRedirects: 0
    })
    await route.fulfill({response})
  } catch {
    // Playwright's raw transport diagnostics can contain Authorization headers.
    throw new Error('Local gateway request failed for ' + pathname)
  }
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
    await checkControls(page, name + ' ' + width)
    if ([320, 768, 1280].includes(width))
      await page.screenshot({path:'browser-results/' + name + '-' + width + '.png', fullPage:true})
  }
  await page.setViewportSize(original)
  if (process.env.ECLEAN_AXE) {
    // Optional local axe-core bundle. Keep rendered user data out of reports.
    if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({path: process.env.ECLEAN_AXE})
    const violations = await page.evaluate(async () => (await window.axe.run()).violations.map(v => v.id))
    expect.soft(violations, 'Accessibility check for ' + name).toEqual([])
  }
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
    page.on('console', message => {
      if (message.type() !== 'error') return
      // Deliberate denials below generate Chromium network diagnostics.
      if (!message.text().startsWith('Failed to load resource:')) errors.push('Console error on ' + role)
    })
    page.on('response', response => {
      if (response.status() < 400) return
      const status = response.status()
      const path = new URL(response.url()).pathname
      // Invalid login, full registration and the directory retry fixture.
      if (role === 'guest' && status === 400 && path === '/auth/v1/token') return
      if (role === 'volunteer' && status === 400 && path === '/rest/v1/rpc/set_event_registration') return
      if (role === 'host' && status === 403 && path === '/rest/v1/events') return
      errors.push('Unexpected HTTP ' + status + ' for ' + role)
    })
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

const withDocuments = process.env.VITE_ENABLE_EVENT_DOCUMENTS === 'true'
const proposal = { name: 'private-plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\nEvent plan\n%%EOF') }

async function create(page, title, org, planting = false, schedule = {}, beforeSubmit) {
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
  for (const [field,value] of Object.entries({ ...values, ...schedule })) await form.locator('[name=' + field + ']').fill(value)
  if (title === individual) {
    await form.locator('[name=permission]').check()
    await page.reload()
    await expect(form.locator('[name=title]')).toHaveValue(title)
    await expect(form.locator('[name=permission]')).not.toBeChecked()
    await expect(form.getByText('Draft saved in this tab.')).toBeVisible()
    await form.getByRole('button', {name:/3. Safety/}).click()
    await expect(form.getByRole('checkbox').first()).toBeFocused()
    await layouts(page,'create')
  }
  for (const box of await form.getByRole('checkbox').all()) await box.check()
  if (beforeSubmit) await beforeSubmit(form)
  else if (withDocuments) await form.locator('[name=document_proposal]').setInputFiles(proposal)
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
  await button(item,type === 'Events' ? 'Confirm and publish' : 'Approve').click()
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
  await guest.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(entry(guest, individual)).toBeVisible()
  await section(volunteer, 'workspace-overview')
  const upcoming = volunteer.getByRole('region', {name: 'Upcoming activities'})
  await expect(upcoming.getByRole('link', {name: individual, exact: true})).toBeVisible()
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
  await section(volunteer,'workspace-overview')
  const feed = volunteer.getByRole('region',{name:'Recent updates'})
  await expect(feed).toContainText('New · Organizer announcement')
  await button(feed,'Mark all as read').click()
  await volunteer.reload()
  await expect(feed).toContainText('Organizer announcement')
  await expect(feed).not.toContainText('New ·')
  await feed.getByRole('link',{name:/Organizer announcement/}).click()
  await expect(entry(volunteer,individual)).toContainText('Bring a water bottle.')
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
  await section(host,'event-workspace')
  const summary = host.locator('details').filter({hasText:organization + ' · Activity overview'})
  await summary.locator('summary').click()
  await expect(summary.locator('.metric-grid')).toBeVisible()
  await layouts(host,'organization-summary')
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
  await layouts(host, 'attendance')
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
  await layouts(host, 'completion-error')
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
  // Observe the print-only layout without opening an operating-system dialog.
  await volunteer.emulateMedia({media:'print'})
  const printed = await record.evaluate(article => {
    const original = window.print
    let result
    window.print = () => {
      const visible = selector => document.querySelector(selector).getClientRects().length > 0
      result = {
        record: visible('.certificate-print .certificate-body'),
        navigation: visible('.site-header'),
        action: visible('.certificate-print button')
      }
    }
    try { article.querySelector('.certificate-wrap button').click() }
    finally { window.print = original }
    return result
  })
  expect(printed).toEqual({record:true, navigation:false, action:false})
  await volunteer.emulateMedia({media:'screen'})
  await expect(volunteer.locator('.certificate-print')).toHaveCount(0)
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
  await section(admin, 'admin-workspace')
  await admin.getByRole('button', {name:/Review history/i}).click()
  await expect(admin.getByRole('article').first()).toBeVisible()
  await layouts(admin, 'review-history')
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
  if (process.env.VITE_ENABLE_EVENT_AVAILABILITY === 'true') {
    await expect(button(volunteer, 'Register for event')).toHaveCount(0)
  } else {
    await button(volunteer, 'Register for event').click()
  }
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
  await expect(button(item,'Confirm and publish')).toHaveCount(0)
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

test('Mobile workspace menu supports keyboard, focus, role restrictions and history', async () => {
  const page = pages.volunteer
  await page.setViewportSize({width:375, height:812})
  await section(page, 'workspace-overview')
  const nav = page.getByRole('navigation',{name:'Workspace navigation'})
  const toggle = nav.getByRole('button',{name:/Workspace sections/})
  const panel = page.locator('#workspace-panel')
  await expect(toggle).toHaveAttribute('aria-expanded','false')
  await toggle.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(nav.getByRole('link',{name:'Overview'})).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await page.keyboard.press('Space')
  await expect(nav.getByRole('link')).toHaveCount(6)
  await expect(nav.getByText('Administration')).toHaveCount(0)
  await layouts(page, 'workspace-menu')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(toggle).toHaveText('My activities')
  await expect(panel).toBeFocused()
  await expect(toggle).toHaveAttribute('aria-expanded','false')
  await page.goBack()
  await expect(toggle).toHaveText('Overview')
  await page.goForward()
  await expect(toggle).toHaveText('My activities')
  await expect(panel).toBeFocused()
  await page.setViewportSize({width:1280,height:900})
  await expect(nav.getByRole('link',{name:'My activities'})).toHaveAttribute('aria-current','page')
})

test('Event checklist supports invalid fields, section jumps and safe discard', async () => {
  const page = pages.volunteer
  await page.setViewportSize({width:320,height:800})
  await section(page,'event-create')
  const form = page.locator('.event-create-form')
  await button(form, 'Submit event for review').click()
  await expect(form.locator('[name=title]')).toBeFocused()
  await expect(form.locator('[name=title]')).toHaveAttribute('aria-invalid','true')
  await form.locator('[name=title]').fill('Demonstration ' + 'x'.repeat(70))
  await form.getByRole('button', {name:/2. Participants/}).click()
  await expect(form.locator('[name=supplies]')).toBeFocused()
  await layouts(page, 'create-validation')
  await button(form,'Discard draft').click()
  await expect(form.locator('[name=host_type]')).toBeFocused()
  await expect(form.locator('[name=title]')).toHaveValue('')
})

test('A direct workspace sign-in does not capture later overview visits', async () => {
  const page = pages.host
  await section(page,'event-create')
  await page.getByLabel('Email', {exact:true}).fill('host@example.com')
  await page.locator('input[name=password]').evaluate((input, password) => { input.value = password }, process.env.ECLEAN_QA_PASSWORD)
  await button(page, 'Sign in').click()
  await expect(page.locator('.event-create-form')).toBeVisible()
  await section(page,'account')
  await expect(page.locator('#workspace-overview')).toBeVisible()
  await page.setViewportSize({width:1024,height:720})
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
  await expect(page.locator('.section-switch')).toBeVisible()
  await checkControls(page, 'Workspace at 200% text')
  await page.evaluate(() => { document.documentElement.style.fontSize = '' })
})

test('Unavailable tab storage warns before leaving and preserves the draft on cancel', async () => {
  const page = pages.volunteer
  await section(page,'event-create')
  const title = page.locator('.event-create-form [name=title]')
  await expect(title).toBeVisible()
  // Keep the Auth session and other storage working. Simulate a failed draft write only.
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function(key, value) {
      if (this === sessionStorage && key.startsWith('eclean:event-draft:')) throw new DOMException('Full', 'QuotaExceededError')
      return original.call(this, key, value)
    }
    const confirm = window.confirm
    window.confirm = () => false
    window.restoreDraftTest = () => {
      Storage.prototype.setItem = original
      window.confirm = confirm
      delete window.restoreDraftTest
    }
  })
  try {
    await title.fill('Demonstration garden')
    await expect(page.getByRole('alert')).toContainText('Draft storage is unavailable')
    await page.getByRole('link', {name:'Back to my events'}).click()
    await expect(page).toHaveURL(/#event-create$/)
    await expect(title).toHaveValue('Demonstration garden')
  } finally {
    await page.evaluate(() => window.restoreDraftTest())
  }
  await title.fill('Demonstration garden cleanup')
  await expect(page.getByText('Draft saved in this tab.')).toBeVisible()
  await button(page, 'Discard draft').click()
})

test('G · private recovery email, one-time reset, persistence and session expiry', async ({browser, baseURL}) => {
  const { recoveryMail } = await import('./recovery-mail.mjs')
  const mail = await recoveryMail()
  const page = await browser.newPage({baseURL})
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === 'https://eclean.invalid') return localGateway(route)
    return url.origin === baseURL ? route.continue() : route.abort()
  })
  try {
    await section(page, 'account')
    await page.getByRole('link', {name:'Forgot password?'}).click()
    await layouts(page, 'forgot-password')
    const send = async email => {
      await page.getByLabel('Email').fill(email)
      await button(page, 'Send reset link').click()
      await expect(page.getByText(/If an account matches/)).toBeVisible()
    }
    await send('missing@example.com')
    await section(page, 'account')
    await section(page, 'forgot-password')
    await send('recovery@example.com')
    const verify = await mail.open()
    const callback = await verify()
    if (!callback.includes('type=recovery') || !callback.includes('reset=1')) throw Error('Unexpected recovery URL format')
    await page.evaluate(url => location.replace(url), callback)
    await expect(button(page,'Save new password')).toBeVisible()
    expect(await page.evaluate(() => !location.hash && !localStorage.length)).toBeTruthy()
    await layouts(page,'reset-password')
    const password = crypto.randomUUID()
    const fill = (field, value) => page.locator('input[name=' + field + ']').evaluate((input,v) => { input.value = v }, value)
    await fill('password', password)
    await fill('confirmation', crypto.randomUUID())
    await button(page,'Save new password').click()
    await expect(page.getByRole('alert')).toContainText('do not match')
    await fill('confirmation', password)
    await button(page,'Save new password').click()
    await expect(page.getByRole('heading', {name:'Password changed'})).toBeVisible()
    await page.getByRole('link',{name:'Back to sign in'}).click()
    await page.getByLabel('Email').fill('recovery@example.com')
    await fill('password', password)
    await button(page,'Sign in').click()
    const nav = page.getByRole('navigation', {name:'Workspace navigation'})
    await expect(nav).toBeVisible()
    await page.reload()
    await expect(nav).toBeVisible()
    // An invalid / reused link must not fall back to an existing session.
    await page.evaluate(url => location.replace(url), await verify())
    await expect(page.getByRole('alert')).toContainText('expired')
    await expect(button(page,'Save new password')).toHaveCount(0)
    await page.getByRole('link',{name:'Back to sign in'}).click()
    await expect(nav).toBeVisible()
    const logout = page.waitForResponse(r => new URL(r.url()).pathname === '/auth/v1/logout')
    await button(page, 'Sign out').click()
    await logout
    await expect(button(page,'Sign in')).toBeVisible()
    await section(page, 'admin-workspace')
    await expect(nav).toHaveCount(0)
    await signIn(page, 'second')
    await section(page, 'profile-workspace')
    await expect(page.getByLabel('Display name')).toBeVisible()
    // Simulate an expired access token and an already revoked refresh token.
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find(k => k.endsWith('-auth-token'))
      const session = JSON.parse(localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({...session, expires_at: 1, refresh_token: crypto.randomUUID()}))
    })
    await page.reload()
    await expect(button(page,'Sign in')).toBeVisible()
    await expect(page.getByLabel('Display name')).toHaveCount(0)
    await signIn(page, 'second')
  } finally {
    await page.unrouteAll({behavior:'wait'})
    mail.close()
    await page.close()
  }
})

// Independent accounts keep these scenarios runnable by title on 09 and on
// the candidates. Never persist user state to a shared browser storage file.
async function persona(browser, baseURL, role, name) {
  const page = await browser.newPage({baseURL, timezoneId:'America/Los_Angeles'})
  page.on('dialog', dialog => dialog.accept())
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === 'https://eclean.invalid') return localGateway(route)
    return url.origin === baseURL || url.protocol === 'blob:' ? route.continue() : route.abort()
  })
  await signIn(page, role)
  if (name) await profile(page, name)
  return page
}

test('M16 C · reject, correct a copy, reapprove and preserve the original', async ({browser,baseURL}) => {
  const host = await persona(browser, baseURL, 'editor', 'Demo editor')
  const admin = await persona(browser, baseURL, 'admin')
  const initial = 'Demo river cleanup plan'
  const revised = 'Demo revised river cleanup'
  const note = 'Name a safe public handover point.'
  await create(host, initial)
  await section(admin,'admin-workspace')
  await admin.getByRole('button',{name:/^Events/}).click()
  const original = entry(admin,initial)
  await original.locator('[name=note]').fill(note)
  await button(original,'Reject').click()
  await expect(original).toHaveCount(0)
  await host.reload()
  const rejected = entry(host,initial)
  await expect(rejected).toContainText('Rejected')
  await expect(rejected).toContainText(process.env.ECLEAN_QA_CANDIDATES === '1' ? note : 'No host note is available')
  await layouts(host,'correction')
  await button(rejected,'Revise as a new event').click()
  const form = host.locator('.event-create-form')
  await expect(form.locator('[name=title]')).toHaveValue(initial)
  await expect(form.locator('[name=permission]')).not.toBeChecked()
  await form.locator('[name=title]').fill(revised)
  await form.locator('[name=waste_handover_plan]').fill('Handover at the marked recovery center desk.')
  for (const box of await form.getByRole('checkbox').all()) await box.check()
  if (withDocuments) await form.locator('[name=document_proposal]').setInputFiles(proposal)
  await button(form,'Submit event for review').click()
  await expect(entry(host,revised)).toContainText('Pending review')
  await review(admin,'Events',revised)
  await host.reload()
  await expect(entry(host,revised)).toContainText('Approved')
  await expect(entry(host,initial)).toContainText('Rejected')
  await section(host,'events')
  await expect(entry(host,revised)).toBeVisible()
  await expect(entry(host,initial)).toHaveCount(0)
  await Promise.all([host.close(), admin.close()])
})

test('M16 A+B · two real schedules from submission to certificate, with a nonmember', async ({browser,baseURL}) => {
  test.setTimeout(300000)
  const admin = await persona(browser,baseURL,'admin')
  const owner = await persona(browser,baseURL,'owner','Demo owner')
  const delegate = await persona(browser,baseURL,'delegate','Demo delegate')
  const host = await persona(browser,baseURL,'individual','Demo individual')
  const volunteer = await persona(browser,baseURL,'second','Demo volunteer')
  const group = 'Demo river association'
  const id = await delegate.locator('#profile-workspace code').innerText()
  await section(owner,'organizations-workspace')
  await owner.getByLabel('Organization name').fill(group)
  await owner.getByLabel('Description').fill('Fictional group for a short practice activity.')
  await button(owner,'Submit for review').click()
  await expect(entry(owner,group)).toContainText('Pending review')
  await review(admin,'Organizations',group)
  await owner.reload()
  const org = entry(owner,group)
  await org.locator('input[name=member]').fill(id)
  await org.locator('select[name=role]').selectOption('organizer')
  await org.locator('input[name=consent]').check()
  await button(org,'Add member').click()
  await expect(org).toContainText(id)

  // Use wall time, including in CI. No clock overrides, privileged fixture
  // updates, skipped triggers, or substitutions of a different completed event.
  const start = Math.ceil((Date.now()+65000)/60000)*60000
  const end = start + 60000
  const manila = t => new Date(t + 8*3600000).toISOString().slice(0,16)
  const events = [[host,'Demo short individual cleanup',null],[delegate,'Demo short group cleanup',group]]
  for (const [manager,title,organization] of events) {
    await create(manager,title,organization,false,{start:manila(start),end:manila(end)})
    await review(admin,'Events',title)
    await join(volunteer,title)
    const item = await participants(manager,title)
    await item.locator('[name=message]').fill('Meet at the marked gate for ' + title)
    await button(item,'Publish announcement').click()
    await expect(item).toContainText('Announcement published.')
    await section(volunteer,'participation')
    await expect(entry(volunteer,title)).toContainText('Meet at the marked gate for ' + title)
  }
  expect(Date.now()).toBeLessThan(start)
  await new Promise(resolve => setTimeout(resolve,end - Date.now() + 1000))
  for (const [manager,title] of events) {
    await manager.reload()
    const item = entry(manager,title)
    await item.locator('summary').filter({hasText:/Attendance and event completion/}).click()
    await item.locator('[name=minutes]').fill('1')
    await button(item,'Save attendance').click()
    await expect(button(item,'Complete event')).toBeEnabled()
    await item.locator('[name=summary]').fill('One bag collected and handed to the recycling desk.')
    await item.locator('[name=waste_basis]').selectOption('Estimated')
    await item.locator('[name=waste_amount]').fill('1 bag')
    await item.locator('[name=handover]').fill('Recycling desk')
    await item.locator('[name=certificates]').check()
    await button(item,'Complete event').click()
    await expect(item.getByRole('heading',{name:'Completed event report'})).toBeVisible()
    await volunteer.reload()
    const record = entry(volunteer,title)
    await expect(record).toContainText('Certificate of Participation')
    await expect(record).toContainText('0h 1m')
    await record.locator('summary').filter({hasText:/Event outcomes/}).click()
    await expect(record).toContainText('One bag collected')
    await expect(record).toContainText('Estimated · 1 bag')
    await expect(record).toContainText('Handover · Recycling desk')
  }
  await section(owner,'event-workspace')
  await expect(entry(owner,events[1][1])).toContainText('Completed')
  await Promise.all([admin, owner, delegate, host, volunteer].map(p => p.close()))
})

test('M16 F · PostgREST protects participants, attendance, capacity, roles and lifecycle', async () => {
  const { permissions } = await import('./permissions.mjs')
  await permissions()
})

// Only transport failures are simulated here. Real Storage denials and transfer
// bytes are checked separately by scripts/check-evidence.mjs on a local stack.
if (process.env.ECLEAN_QA_CANDIDATES === '1') {
  test('M16 H · private site consent, invalid file, failed transfer, retry and removal', async ({browser,baseURL}) => {
    const page = await persona(browser,baseURL,'editor','Demo editor')
    let attempts = 0
    let exists = false
    await page.route('https://eclean.invalid/storage/v1/**', async route => {
      const req = route.request()
      const path = new URL(req.url()).pathname
      if (!path.includes('eclean-location-evidence')) return route.abort()
      if (path.includes('/list/')) return route.fulfill({json:exists ? [{name:'site'}] : []})
      if (req.method() === 'DELETE') {
        exists = false
        return route.fulfill({json:[{name:'site'}]})
      }
      if (req.method() === 'POST' && path.endsWith('/site')) {
        attempts++
        if (attempts === 1) return route.fulfill({status:403,json:{statusCode:403,error:'refused',message:'Test failure'}})
        exists = true
        return route.fulfill({json:{Key:'private/site'}})
      }
      return route.abort()
    })
    await section(page,'location-suggestions')
    const title = 'Demo private review site'
    await page.getByLabel('Public location').fill(title)
    await page.getByLabel('Why this location?').fill('Demo cleanup site near the park entrance.')
    await button(page,'Submit suggestion').click()
    const item = entry(page,title)
    const file = item.locator('input[type=file]')
    const upload = button(item,'Upload site photo')
    await file.setInputFiles({name:'wrong.png',mimeType:'image/png',buffer:Buffer.from('not an image')})
    await upload.click()
    await expect(item.getByRole('checkbox')).toBeFocused()
    await item.getByRole('checkbox').check()
    await upload.click()
    await expect(item.getByRole('alert')).toContainText('does not match')
    expect(attempts).toBe(0)
    await file.setInputFiles({name:'site.png',mimeType:'image/png',
      buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')})
    await upload.click()
    await expect(item.getByRole('alert')).toContainText('upload could not be confirmed')
    await upload.click()
    await expect(button(item,'View site photo')).toBeVisible()
    expect(attempts).toBe(2)
    await layouts(page,'private-site')
    await button(item,'Remove site photo').click()
    await expect(file).toBeVisible()
    expect(exists).toBeFalsy()
    await page.close()
  })
}

if (process.env.ECLEAN_QA_CONFIRMATION === '1') {
  test('M16 G confirmation · require a real local email link before workspace access', async () => {
    const { recoveryMail } = await import('./recovery-mail.mjs')
    const page = pages.guest
    let mail = await recoveryMail()
    const credentials = async () => {
      await page.getByLabel('Email', {exact:true}).fill('confirm@example.com')
      await page.locator('input[name=password]').evaluate((input,value) => { input.value = value }, process.env.ECLEAN_QA_PASSWORD)
    }
    try {
      await section(page,'signup')
      await credentials()
      await button(page,'Create account').click()
      await expect(page.getByRole('status')).toContainText('Check your inbox')
      await mail.open()
      mail.close()
      await section(page,'account')
      await credentials()
      await button(page,'Sign in').click()
      await expect(page.getByRole('alert')).toContainText('Confirm your email')
      await expect(page.getByRole('navigation',{name:'Workspace navigation'})).toHaveCount(0)
      mail = await recoveryMail()
      // This isolated provider uses a one-second resend interval.
      await new Promise(resolve => setTimeout(resolve,1100))
      await button(page,'Resend confirmation email').click()
      await expect(page.getByRole('status')).toContainText('Check your inbox')
      const verify = await mail.open()
      const callback = await verify()
      if (!callback.includes('type=signup')) throw Error('Unexpected confirmation URL format')
      // Open the email as a new document. Only changing the hash on the
      // existing sign-in page would skip Supabase's startup callback.
      await page.goto('about:blank')
      await page.evaluate(url => location.replace(url), callback)
      await expect(page.getByRole('link',{name:'My workspace'})).toBeVisible()
      expect(await page.evaluate(() => !location.hash.includes('access_token'))).toBeTruthy()
      await profile(page,'Confirmed volunteer')
      await page.reload()
      await expect(page.getByLabel('Display name')).toHaveValue('Confirmed volunteer')
      await page.goto('about:blank')
      await page.evaluate(url => location.replace(url), await verify())
      await expect(page.getByRole('alert')).toContainText('expired')
      await expect(page.getByText(/For account confirmation/)).toBeVisible()
      await expect(button(page,'Save new password')).toHaveCount(0)
      await page.getByRole('link',{name:'Back to sign in'}).click()
      await expect(page.getByRole('navigation',{name:'Workspace navigation'})).toBeVisible()
      // Let the authenticated overview finish its queries before closing the gateway.
      await page.waitForLoadState('networkidle')
    } finally { mail.close() }
  })
}

test('Hosting documents stay private from selection through admin confirmation', async ({browser, baseURL}) => {
  test.skip(!withDocuments, 'Requires candidate 13')
  const host = await persona(browser, baseURL, 'editor', 'Activity host')
  const admin = await persona(browser, baseURL, 'admin')
  const title = 'Saturday neighborhood cleanup'
  await section(host, 'event-create')
  const form = host.locator('.event-create-form')
  const picker = form.getByLabel('Event proposal', {exact:true})
  await picker.setInputFiles(proposal)
  await form.locator('[name=title]').fill(title)
  expect(await host.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(proposal.name)
  await host.reload()
  await expect(picker).toHaveValue('')
  await form.getByRole('button', {name:/4. Documents/}).click()
  await expect(picker).toBeFocused()
  await picker.setInputFiles({name:'plan.txt', mimeType:'text/plain', buffer:Buffer.from('text')})
  await expect(form.getByRole('alert')).toContainText('PDF, JPEG or PNG')
  await button(form, 'Remove Event proposal').click()
  await expect(picker).toHaveValue('')
  await create(host, title, null, false, {}, async form => {
    await button(form, 'Submit event for review').click()
    await expect(form.getByRole('alert')).toContainText('Attach at least one')
    await picker.setInputFiles({...proposal, buffer:Buffer.from('wrong type')})
    await button(form, 'Submit event for review').click()
    await expect(form.getByRole('alert')).toContainText('does not match')
    await form.locator('[name=document_permission]').setInputFiles(proposal)
    await picker.setInputFiles(proposal)
    await layouts(host, 'hosting-documents')
  })
  await expect(entry(host,title)).toContainText('Site or barangay permission')
  await expect(host.getByRole('link',{name:'Review and confirm events'})).toHaveCount(0)
  await section(admin, 'account')
  await admin.getByRole('link',{name:'Review and confirm events'}).click()
  const item = entry(admin,title)
  await expect(item).toContainText('Hosting documents')
  await expect(item).not.toContainText(proposal.name)
  const downloading = admin.waitForEvent('download')
  await button(item, 'Download Event proposal').click()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(/^eclean-.*-proposal\.pdf$/)
  expect(await readFile(await download.path())).toEqual(proposal.buffer)
  await layouts(admin, 'event-confirmation')
  await button(item,'Confirm and publish').click()
  await expect(item).toHaveCount(0)
  await expect(admin.getByText(title + ' was approved.')).toBeVisible()
  await admin.getByRole('button',{name:/Review history/}).click()
  await expect(entry(admin,title)).toContainText('approved')
  const guest = await browser.newPage({baseURL})
  await guest.route('https://eclean.invalid/**', localGateway)
  await section(guest, 'events')
  await entry(guest,title).getByRole('link').click()
  await expect(guest.locator('h1')).toHaveText(title)
  await expect(guest.getByText('Hosting documents')).toHaveCount(0)
  await Promise.all([host.close(), admin.close(), guest.close()])
})
