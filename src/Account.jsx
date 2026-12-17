import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { authMessage, workspaceMessage } from './account-helpers.js'
import { Organizations, loadOrganizations } from './Organizations.jsx'
import EventWorkspace from './EventWorkspace.jsx'
import MyActivities from './MyActivities.jsx'
import LocationSuggestions from './LocationSuggestions.jsx'
import AdminDashboard, { Metrics } from './Dashboards.jsx'
import Icon from './Icon.jsx'
import { ForgotPassword } from './PasswordRecovery.jsx'
import Updates from './Updates.jsx'
import WorkspaceNav, { useWorkspaceNavigation } from './WorkspaceNav.jsx'

import { usePublicEvents } from './usePublicEvents.js'
import { activityStatus } from './workspace-navigation.js'
import { displayManila } from './event-time.js'

function UpcomingActivities() {
  const { items, loading, error, refresh } = usePublicEvents()
  const now = Date.now()
  const upcoming = items.filter(item => activityStatus(item, now) === 'Upcoming').slice(0, 3)
  return <section className="work-card" aria-label="Upcoming activities">
    <div className="section-heading">
      <h3>Upcoming activities</h3>
      <button type="button" className="secondary-btn" disabled={loading} onClick={refresh}>Refresh activities</button>
    </div>
    {error ? <p role="alert">{error}</p> : upcoming.length ? upcoming.map(item =>
      <p key={item.id}>
        <a href={'#activity/' + item.id}>{item.title}</a><br/>
        <time dateTime={item.starts_at}>{displayManila(item.starts_at)} PHT</time> · {item.location}
      </p>
    ) : <p>{loading ? 'Loading activities…' : 'No upcoming activities yet.'}</p>}
    <a className="secondary-btn" href="#events">Explore all activities</a>
  </section>
}

export default function Account({ user, ready, expired, signingOut, signOut, signOutError, hash, onProfileSaved }) {
  if (!supabase) return <section className="workspace work-card auth-card" id="account">
    <Icon name="users" size={28}/><h1>Community workspace</h1>
    <p className="notice">Sign-in is unavailable. You can still <a href="#events">explore activities</a>.</p>
  </section>
  if (!ready) return <p role="status">Checking your session…</p>
  return <section className="workspace" id="account">
    {signOutError && <p role="alert" className="work-message">{signOutError}</p>}
    {!user && hash === '#forgot-password' ? <ForgotPassword/> : user ? <>
      <h1 className="sr-only">Community workspace</h1>
      <Workspace signOut={signOut} signingOut={signingOut} key={user.id} user={user} hash={hash} onProfileSaved={onProfileSaved} />
    </> : <AuthForm signup={hash === '#signup'} expired={expired} />}
  </section>
}

function AuthForm({ signup, expired }) {
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState(false)
  const [unconfirmedEmail, setUnconfirmedEmail] = useState('')
  const pending = useRef(false)

  useEffect(() => {
    setError('')
    setShow(false)
    setUnconfirmedEmail('')
    setConfirmation(false)
  }, [signup])

  async function submit(e) {
    e.preventDefault()
    if (pending.current) return
    const form = e.currentTarget
    const resend = e.nativeEvent.submitter?.value === 'resend'
    const email = form.elements.email.value.trim()
    const password = form.elements.password.value
    pending.current = true
    setBusy(true)
    setError('')
    setConfirmation(false)
    setUnconfirmedEmail('')
    try {
      const { data, error } = resend
        ? await supabase.auth.resend({ type: 'signup', email: unconfirmedEmail })
        : signup ? await supabase.auth.signUp({ email, password })
          : await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      if (resend || (signup && !data.session)) {
        form.elements.password.value = ''
        setShow(false)
        setConfirmation(true)
      }
    } catch (error) {
      if (error.code === 'email_not_confirmed') setUnconfirmedEmail(email)
      setError(authMessage(error))
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  const title = signup ? 'Create account' : 'Sign in'
  return <div className="work-card auth-card">
    <h1>{title}</h1>
    <p>Use one account to volunteer, host your own activities and manage organizations.</p>
    {expired && <p className="notice" role="status">Your session ended. Sign in again to continue.</p>}
    {confirmation && <p role="status" className="work-message">Check your inbox and spam folder. Open the confirmation link, then sign in and save your display name.</p>}
    <form className="work-form" onSubmit={submit} aria-busy={busy}>
      <label>Email<input name="email" type="email" autoComplete="username" readOnly={busy} required
        onChange={() => { setUnconfirmedEmail(''); setError('') }} /></label>
      <label>Password<input key={title} name="password" type={show ? 'text' : 'password'}
        autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined} readOnly={busy} required
        aria-describedby={signup ? 'password-hint' : undefined} /></label>
      {signup && <p id="password-hint" className="field-help">Use at least 8 characters. Choose a unique password you do not use elsewhere.</p>}
      <label className="check-line"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} />Show password</label>
      {error && <p role="alert" className="work-message">{error}</p>}
      <button className="primary-btn" disabled={busy}>{busy ? 'Please wait…' : title}</button>
      {unconfirmedEmail && <button type="submit" className="secondary-btn" value="resend" formNoValidate>Resend confirmation email</button>}
    </form>
    {!signup && <a className="password-link" href="#forgot-password">Forgot password?</a>}
    <a href={signup ? '#account' : '#signup'} className="secondary-btn" aria-disabled={busy}
      onClick={e => { if (busy) e.preventDefault() }}>
      {signup ? 'Already registered? Sign in' : 'New to eClean? Create an account'}
    </a>
  </div>
}

function Workspace({ user, hash, onProfileSaved, signOut, signingOut }) {
  const [identity, setIdentity] = useState(null)
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  const [orgDraft, setOrgDraft] = useState({ name: '', description: '' })
  const { sections, active } = useWorkspaceNavigation(!!identity?.admin, !!identity, hash)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setFailed(false)
    Promise.all([
      supabase.from('profiles').select('display_name,contact_phone,contact_email,barangay,skills,availability,bio').eq('id', user.id).abortSignal(signal).maybeSingle(),
      supabase.from('platform_admins').select('user_id').eq('user_id', user.id).abortSignal(signal).maybeSingle()
    ]).then(([profile, admin]) => {
      if (signal.aborted) return
      if (profile.error || admin.error) setFailed(true)
      else setIdentity({ profile: profile.data, admin: admin.data?.user_id === user.id })
    }).catch(() => { if (!signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [user.id, revision])

  if (!identity || failed) return <div className="section-heading">
    {failed ? <p className="work-message" role="alert">
      We could not load your account. <button className="secondary-btn" onClick={() => setRevision(n => n + 1)}>Retry</button>
    </p> : <p role="status">Loading workspace…</p>}
    <button className="secondary-btn" disabled={signingOut} onClick={signOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
  </div>
  const { profile, admin } = identity
  function saveProfile(profile) {
    setIdentity({ profile, admin })
    onProfileSaved?.(profile)
  }

  return <div className="workspace-layout">
    <WorkspaceNav sections={sections} active={active} create={hash === '#event-create'} signOut={signOut} signingOut={signingOut}/>
    <div className="workspace-content" id="workspace-panel" tabIndex={-1}
      role="region" aria-label={hash === '#event-create' ? 'Create an event' : sections.find(section => section.id === active).label + ' workspace'}>
      {active === 'workspace-overview' && <section id="workspace-overview" aria-label="Volunteer overview">
        <div className="welcome-panel">
          <p className="eyebrow"><Icon name="pin" size={17}/>Iligan City</p>
          <h2>{profile ? 'Welcome, ' + profile.display_name : 'Welcome to eClean'}</h2>
          <p>{profile ? 'Find your next activity or bring volunteers together for a project of your own.'
            : 'Save a display name so hosts can identify you when you register.'}</p>
          <div className="quick-actions">
            {admin && <a href="#admin-workspace" className="primary-btn"><Icon name="shield" size={18}/>Review and confirm events</a>}
            {!profile && <a href="#profile-workspace" className="primary-btn"><Icon name="person" size={18}/>Set up your profile</a>}
            <a className={profile ? 'primary-btn' : 'secondary-btn'} href="#events"><Icon name="search" size={18}/>Find an activity</a>
            <a className="secondary-btn" href="#participation"><Icon name="calendar" size={18}/>View my registrations</a>
            <a className="secondary-btn" href="#event-create"><Icon name="plus" size={18}/>Create an event</a>
          </div>
        </div>
        <Metrics scope="volunteer" revision={revision} />
        <UpcomingActivities/>
        <Updates userId={user.id}/>
      </section>}
      <section id="profile-workspace" hidden={active !== 'profile-workspace'} aria-label="Account and profile">
        <Profile user={user} profile={profile} onSave={saveProfile} />
      </section>
      {active === 'participation' && <MyActivities user={user} />}
      {active === 'location-suggestions' && <LocationSuggestions user={user} admin={admin} />}
      {(['organizations-workspace', 'event-workspace'].includes(active) || (active === 'admin-workspace' && admin)) &&
        <OrganizationAccess key={active} active={active} user={user} create={hash === '#event-create'} draft={orgDraft} setDraft={setOrgDraft} />}
    </div>
  </div>
}

function OrganizationAccess({ active, user, create, draft, setDraft }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [revision, setRevision] = useState(0)
  const refresh = () => setRevision(n => n + 1)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setFailed(false)
    setRefreshing(true)
    loadOrganizations(user.id, active === 'organizations-workspace', signal)
      .then(result => { if (!signal.aborted) setData(result) })
      .catch(() => { if (!signal.aborted) setFailed(true) })
      .finally(() => { if (!signal.aborted) setRefreshing(false) })
    return () => controller.abort()
  }, [active, user.id, revision])

  if (!data && !failed) return <p role="status">Checking organization access…</p>
  return <>
    {failed && <p className="work-message" role="alert">
      Could not refresh your organizations. <button className="secondary-btn" onClick={refresh}>Retry</button>
    </p>}
    {active === 'organizations-workspace' && data &&
      <Organizations {...data} user={user} refresh={refresh} refreshing={refreshing} draft={draft} setDraft={setDraft} />}
    {active === 'event-workspace' &&
      <EventWorkspace organizations={data?.organizations || []} memberships={data?.memberships || []} user={user} create={create} />}
    {active === 'admin-workspace' && data && <AdminDashboard {...data} user={user} onReview={refresh} />}
  </>
}

function Profile({ user, profile, onSave }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [copyMessage, setCopyMessage] = useState('')

  async function save(e) {
    e.preventDefault()
    if (busy) return
    const fields = e.currentTarget.elements
    const field = fields.namedItem('name')
    const display_name = field.value.trim()
    setMessage('')
    if (display_name.length < 2) {
      setError('Enter at least two characters for your display name.')
      field.focus()
      return
    }
    const optional = key => fields.namedItem(key).value.trim() || null
    const phone = optional('contact_phone')?.replace(/[ ()-]/g, '') || null
    if (optional('contact_phone') && !/^\+?\d{7,15}$/.test(phone || '')) {
      setError('Enter 7 to 15 digits, optionally starting with +.')
      fields.namedItem('contact_phone').focus()
      return
    }
    const details = {
      display_name, contact_phone: phone, contact_email: optional('contact_email'),
      barangay: optional('barangay'), skills: optional('skills'),
      availability: optional('availability'), bio: optional('bio'),
    }
    setBusy(true)
    setError('')
    try {
      const table = supabase.from('profiles')
      const request = profile ? table.update(details).eq('id', user.id) : table.insert(details)
      const result = await request.select('id').single()
      if (result.error) throw result.error
      field.value = display_name
      for (const [key, value] of Object.entries(details)) {
        if (key !== 'display_name') fields.namedItem(key).value = value || ''
      }
      setMessage('Profile saved.')
      onSave(details)
    } catch (error) { setError(workspaceMessage(error)) }
    finally { setBusy(false) }
  }

  async function copyId() {
    try {
      await navigator.clipboard.writeText(user.id)
      setCopyMessage('Account ID copied.')
    } catch {
      setCopyMessage('Select and copy the account ID shown above.')
    }
  }

  return <>
    <div className="panel-heading"><h2>Account and profile</h2><p>Signed in as {user.email}</p></div>
    <article className="work-card">
      <h3>Volunteer profile</h3>
      <p id="name-hint">Hosts see your display name when you register. Changes apply to new registrations.</p>
      <form onSubmit={save} onChange={() => { setMessage(''); setError('') }} className="work-form">
        <label>Display name<input name="name" aria-describedby="name-hint" autoComplete="nickname" defaultValue={profile?.display_name || ''}
          minLength={2} maxLength={100} readOnly={busy} required /></label>
        <p className="field-help">Everything below is optional and private to your account. Use fictional details for this prototype.</p>
        <fieldset className="form-section" disabled={busy}>
          <legend>Contact details</legend>
          <div className="form-fields">
            <div className="form-two">
              <label>Phone number<input type="tel" name="contact_phone" autoComplete="tel" maxLength={30}
                placeholder="09XX XXX XXXX" defaultValue={profile?.contact_phone || ''} /></label>
              <label>Contact email<input type="email" name="contact_email" autoComplete="email" maxLength={254}
                pattern=".+@.+[.].+" title="Use an address like name@example.org" aria-describedby="email-hint"
                defaultValue={profile?.contact_email || ''} /></label>
            </div>
            <p className="field-help" id="email-hint">Your sign-in email stays the same.</p>
            <label>Barangay<input name="barangay" maxLength={80} placeholder="e.g. Tibanga"
              defaultValue={profile?.barangay || ''} /></label>
          </div>
        </fieldset>
        <fieldset className="form-section" disabled={busy}>
          <legend>About your volunteering</legend>
          <div className="form-fields">
            <label>Skills and interests<input name="skills" maxLength={160} placeholder="e.g. Tree planting, photography"
              defaultValue={profile?.skills || ''} /></label>
            <label>Availability<input name="availability" maxLength={100} placeholder="e.g. Saturday mornings"
              defaultValue={profile?.availability || ''} /></label>
            <label>Short bio (up to 400 characters)<textarea name="bio" maxLength={400} rows={3}
              placeholder="What motivates you to volunteer?" defaultValue={profile?.bio || ''} /></label>
          </div>
        </fieldset>
        {error && <p className="work-message" role="alert">{error}</p>}
        {message && <p className="work-message" role="status">{message}</p>}
        <div className="work-actions"><button className="primary-btn" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></div>
      </form>
    </article>
    <article className="work-card">
      <h3>Organization membership</h3>
      <p>Share this ID privately with an organization owner only when you agree to join. You can volunteer without membership.</p>
      <p className="account-id">Account ID <code>{user.id}</code></p>
      <div className="work-actions">
        <button className="secondary-btn" onClick={copyId}>Copy account ID</button>
        <a className="secondary-btn" href="#organizations-workspace">Manage organizations</a>
      </div>
      {copyMessage && <p role="status">{copyMessage}</p>}
    </article>
  </>
}
