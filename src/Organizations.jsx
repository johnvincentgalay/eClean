import { useRef, useState } from 'react'
import { withFeedback } from './feedback.js'
import Icon from './Icon.jsx'
import { supabase } from './supabase.js'
import { validateMember, workspaceMessage } from './account-helpers.js'

// RLS allows owners to see their own rosters. Hosting and moderation only
// need the current person's memberships, never the rest of the roster.
export async function loadOrganizations(userId, includeRosters, signal) {
  const members = supabase.from('organization_members')
    .select('organization_id,user_id,role,organizations(id,name,created_by,review_status)')
  if (!includeRosters) members.eq('user_id', userId)
  const [owned, rows] = await Promise.all([
    supabase.from('organizations').select('id,name,description,created_by,review_status')
      .eq('created_by', userId).order('created_at', { ascending: false }).abortSignal(signal),
    members.order('created_at').abortSignal(signal)
  ])
  if (owned.error || rows.error) throw owned.error || rows.error
  const joined = rows.data.filter(m => m.user_id === userId).map(m => m.organizations).filter(Boolean)
  const groups = includeRosters ? await withFeedback(owned.data, 'organization', signal) : owned.data
  return { organizations: [...groups, ...joined], memberships: rows.data }
}

const reviewLabels = { pending: 'Pending review', approved: 'Approved', rejected: 'Rejected' }
const membershipTable = () => supabase.from('organization_members')

export function Organizations({ user, organizations, memberships, refresh, refreshing, draft, setDraft }) {
  const owned = organizations.filter(o => o.created_by === user.id)
  const joined = memberships.filter(m => m.user_id === user.id)
  const [feedback, setFeedback] = useState(null)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const disabled = busy || refreshing

  function feedbackFor(id) {
    if (feedback?.id !== id) return null
    return <p role={feedback.error ? 'alert' : 'status'} className="work-message">{feedback.text}</p>
  }

  async function mutate(id, action, success, reset) {
    if (pending.current || refreshing) return
    pending.current = true
    setBusy(true)
    setFeedback({ id, text: 'Saving changes…' })
    try {
      const result = await action()
      if (result.error) throw result.error
      setFeedback({ id, text: success })
      reset?.()
      refresh()
    } catch (error) {
      setFeedback({ id, error: true, text: workspaceMessage(error) })
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function register(e) {
    e.preventDefault()
    const name = draft.name.trim()
    const description = draft.description.trim()
    if (name.length < 2 || description.length < 10) {
      setFeedback({ id: 'register', error: true, text: 'Use at least 2 characters for the name and 10 for the description, excluding surrounding spaces.' })
      return
    }
    mutate('register', () => supabase.from('organizations').insert({ name, description }).select('id').single(),
      'Organization submitted for administrator review.', () => setDraft({ name: '', description: '' }))
  }

  function add(e, org, rows) {
    e.preventDefault()
    const form = e.currentTarget
    const member = validateMember(new FormData(form), user.id, rows)
    if (member.error) {
      setFeedback({ id: 'add-' + org.id, error: true, text: member.error })
      return
    }
    mutate('add-' + org.id, () => membershipTable().insert({ organization_id: org.id, ...member }).select('user_id').single(),
      'Member added.', () => form.reset())
  }

  function roleChange(row, role) {
    const warning = role === 'organizer'
      ? 'Confirm this member agreed to manage events, view participant lists and record attendance.'
      : 'This person will lose access to event management and participant lists.'
    if (!window.confirm('Change the role for ' + row.user_id + '? ' + warning)) return
    mutate(row.organization_id, () => membershipTable().update({ role })
      .eq('organization_id', row.organization_id).eq('user_id', row.user_id).select('user_id').single(), 'Role updated.')
  }

  function remove(row, name) {
    const leaving = row.user_id === user.id
    const question = leaving ? 'Leave “' + name + '”?' : 'Remove ' + row.user_id + ' from “' + name + '”?'
    if (!window.confirm(question + ' Membership and any organizer access will end immediately.')) return
    mutate(leaving ? 'joined' : row.organization_id, () => membershipTable().delete()
      .eq('organization_id', row.organization_id).eq('user_id', row.user_id).select('user_id').single(),
      leaving ? 'You left the organization.' : 'Membership removed.')
  }

  return <section id="organizations-workspace" aria-label="Organizations and memberships">
    <div className="panel-heading">
      <h2>Organizations</h2>
      <p>Manage your groups or register a formal organization or informal group. You can also volunteer or host as an individual.</p>
      <div className="work-actions">
        <button className="secondary-btn" disabled={disabled} onClick={refresh}>
          <Icon name="refresh" size={18} /><span aria-live="polite">{refreshing ? 'Refreshing…' : 'Refresh organizations'}</span>
        </button>
        <a className="secondary-btn" href="#profile-workspace"><Icon name="person" size={18} />Find my account ID</a>
      </div>
    </div>
    <h3 className="work-heading">Organizations you own</h3>
    {!owned.length && <div className="empty">
      <strong>No organizations registered yet.</strong>
      <p>Use the registration form below to submit your group for review.</p>
    </div>}
    {owned.map(org => {
      const rows = memberships.filter(m => m.organization_id === org.id)
      const approved = org.review_status === 'approved'
      return <article key={org.id} className="work-card" aria-label={org.name}>
        <div className="section-heading">
          <h3>{org.name}</h3>
          <div className="record-status">
            <span className={'status-tag review-' + org.review_status}>{reviewLabels[org.review_status] || org.review_status}</span>
            <span className="status-tag">Owner</span>
          </div>
        </div>
        <p className="organization-description">{org.description}</p>
        {!approved ? <p className="notice">{org.review_status === 'pending'
          ? 'Once an administrator approves your group, you can add members and host events for the organization.'
          : <><strong>What needs to change</strong><br/>{org.correction || 'No host note is available. Ask the reviewer for details before applying again.'}</>}</p> : <>
          <div className="work-actions">
            <a className="secondary-btn" href="#event-workspace"><Icon name="calendar" size={18} />Manage events</a>
          </div>
          <div className="member-heading">
            <h4 id={'members-' + org.id}><Icon name="users" size={18} /> Members ({rows.length})</h4>
            <p className="field-help" id={'roles-' + org.id}>
              Only owners can add members or change roles. Organizers can manage events, view participant lists and record attendance.
            </p>
          </div>
          {rows.length ? <ul className="member-list" aria-labelledby={'members-' + org.id}>
            {rows.map(row => <li className="member-row" key={row.user_id}>
              <div className="member-identity">
                <span className="field-help">Account ID</span>
                <code>{row.user_id}</code>
              </div>
              <label>Role<select value={row.role} disabled={disabled} aria-label={'Role for ' + row.user_id}
                aria-describedby={'roles-' + org.id} onChange={e => roleChange(row, e.target.value)}><RoleOptions /></select></label>
              <button className="secondary-btn danger-btn" disabled={disabled} aria-label={'Remove ' + row.user_id}
                onClick={() => remove(row, org.name)}><Icon name="close" size={18} />Remove</button>
            </li>)}
          </ul> : <p className="empty">No members yet. Add your first member below.</p>}
          {feedbackFor(org.id)}
          <form className="work-form member-form" onSubmit={e => add(e, org, rows)} aria-labelledby={'add-' + org.id}>
            <div>
              <h4 id={'add-' + org.id}>Add a member</h4>
              <p className="field-help" id={'account-help-' + org.id}>Ask the person to send you their profile’s account ID privately. Access begins immediately.</p>
            </div>
            <div className="form-two">
              <label>Consenting member's account ID<input name="member" autoCapitalize="none" spellCheck={false} autoComplete="off"
                aria-describedby={'account-help-' + org.id} required disabled={disabled} /></label>
              <label>Role<select name="role" aria-describedby={'roles-' + org.id} disabled={disabled}><RoleOptions /></select></label>
            </div>
            <label className="check-line"><input name="consent" type="checkbox" required disabled={disabled} />This person agreed to join this organization in the selected role.</label>
            {feedbackFor('add-' + org.id)}
            <div className="work-actions"><button className="primary-btn" disabled={disabled}><Icon name="plus" size={18} />Add member</button></div>
          </form>
        </>}
      </article>
    })}
    <h3 className="work-heading">Organizations you joined</h3>
    {feedbackFor('joined')}
    {!joined.length && <div className="empty">
      <strong>No memberships yet.</strong>
      <p>Share your account ID privately with an owner to join a group.</p>
    </div>}
    {joined.map(row => {
      const name = row.organizations?.name || 'Organization'
      const organizer = row.role === 'organizer'
      return <article className="work-card" key={row.organization_id} aria-label={name}>
        <div className="section-heading">
          <h3>{name}</h3>
          <div className="record-status"><span className="status-tag">{organizer ? 'Organizer' : 'Member'}</span></div>
        </div>
        <p className="field-help">{organizer
          ? 'You can manage events, view participant lists and record attendance.'
          : 'Ask the owner to change your role if you need to manage events.'}</p>
        <div className="work-actions membership-actions">
          {organizer && <a className="secondary-btn" href="#event-workspace"><Icon name="calendar" size={18} />Manage events</a>}
          <button className="secondary-btn danger-btn" disabled={disabled} onClick={() => remove(row, name)}>Leave organization</button>
        </div>
      </article>
    })}
    <h3 className="work-heading" id="organization-registration">Register an organization</h3>
    <article className="work-card" aria-labelledby="organization-registration">
      <p className="notice">Approved organization details are public. Leave out private contact information.</p>
      <form className="work-form" onSubmit={register}>
        <div>
          <label>Organization name<input name="name" value={draft.name} minLength={2} maxLength={120} aria-describedby="organization-name-hint"
            onChange={e => setDraft({ ...draft, name: e.target.value })} readOnly={busy} required /></label>
          <p id="organization-name-hint" className="field-help">Required · 2–120 characters</p>
        </div>
        <div>
          <label>Description<textarea name="description" value={draft.description} minLength={10} maxLength={1500} aria-describedby="organization-description-hint"
            onChange={e => setDraft({ ...draft, description: e.target.value })} readOnly={busy} required /></label>
          <p id="organization-description-hint" className="field-help">Describe your group’s environmental work. Required · 10–1,500 characters</p>
        </div>
        {feedbackFor('register')}
        <div className="work-actions"><button className="primary-btn" disabled={disabled}>Submit for review</button></div>
      </form>
    </article>
  </section>
}

function RoleOptions() {
  return <><option value="member">Member</option><option value="organizer">Organizer</option></>
}
