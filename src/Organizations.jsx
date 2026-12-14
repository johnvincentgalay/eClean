import { useRef, useState } from 'react'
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
  return { organizations: [...owned.data, ...joined], memberships: rows.data }
}

const roleHelp = 'Members belong to the group. Organizers can also manage events, view participant lists and record attendance.'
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
    setFeedback(null)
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
      setFeedback({ id: org.id, error: true, text: member.error })
      return
    }
    mutate(org.id, () => membershipTable().insert({ organization_id: org.id, ...member }).select('user_id').single(),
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
      <p>Formal organizations and informal groups can apply. You can always volunteer or host as an individual.</p>
      <div className="work-actions">
        <button className="secondary-btn" disabled={disabled} onClick={refresh}>{refreshing ? 'Refreshing…' : 'Refresh organizations'}</button>
        <a className="secondary-btn" href="#profile-workspace">Find my account ID</a>
      </div>
    </div>
    <h3 className="work-heading">Organizations you own</h3>
    {!owned.length && <p>No organizations registered yet.</p>}
    {owned.map(org => {
      const rows = memberships.filter(m => m.organization_id === org.id)
      const approved = org.review_status === 'approved'
      return <article key={org.id} className="work-card" aria-label={org.name}>
        <div className="section-heading">
          <h4><strong>{org.name}</strong></h4>
          <span className={'status-tag review-' + org.review_status}>{org.review_status}</span>
        </div>
        <p>{org.description}</p>
        {!approved ? <p className="field-help">{org.review_status === 'pending'
          ? 'An administrator must approve this application before you can add members or host for this organization.'
          : 'This application was declined. Review the group details before applying again.'}</p> : <>
          <div className="work-actions"><a className="secondary-btn" href="#event-workspace">Manage events</a></div>
          <h4><strong>Members ({rows.length})</strong></h4>
          <p className="field-help">{roleHelp} Only the owner can add people or change their roles.</p>
          {rows.map(row => <div className="member-row" key={row.user_id}>
            <code>{row.user_id}</code>
            <label>Role<select value={row.role} disabled={disabled} aria-label={'Role for ' + row.user_id}
              onChange={e => roleChange(row, e.target.value)}><RoleOptions /></select></label>
            <button className="secondary-btn danger-btn" disabled={disabled} aria-label={'Remove ' + row.user_id}
              onClick={() => remove(row, org.name)}>Remove</button>
          </div>)}
          {feedbackFor(org.id)}
          <form className="work-form" onSubmit={e => add(e, org, rows)}>
            <p className="field-help">Ask the person to copy their account ID from their profile and send it privately. Access begins immediately.</p>
            <div className="form-two">
              <label>Consenting member's account ID<input name="member" autoCapitalize="none" spellCheck={false} autoComplete="off" required disabled={disabled} /></label>
              <label>Role<select name="role" disabled={disabled}><RoleOptions /></select></label>
            </div>
            <label className="check-line"><input name="consent" type="checkbox" required disabled={disabled} />This person agreed to join this organization in the selected role.</label>
            <div className="work-actions"><button className="primary-btn" disabled={disabled}>Add member</button></div>
          </form>
        </>}
      </article>
    })}
    <h3 className="work-heading">Organizations you joined</h3>
    {feedbackFor('joined')}
    {!joined.length && <p>No memberships yet. Share your account ID privately with an owner to join a group.</p>}
    {joined.map(row => {
      const name = row.organizations?.name || 'Organization'
      return <article className="work-card" key={row.organization_id}>
        <div className="section-heading"><h4><strong>{name}</strong></h4><span className="status-tag">{row.role}</span></div>
        <div className="work-actions">
          {row.role === 'organizer' && <a className="secondary-btn" href="#event-workspace">Manage events</a>}
          <button className="secondary-btn danger-btn" disabled={disabled} onClick={() => remove(row, name)}>Leave organization</button>
        </div>
      </article>
    })}
    <h3 className="work-heading">Register an organization</h3>
    <article className="work-card">
      <p>Describe your group’s environmental work. Approved organization details are public. Leave out private contact information.</p>
      <form className="work-form" onSubmit={register}>
        <label>Organization name<input name="name" value={draft.name} minLength={2} maxLength={120}
          onChange={e => setDraft({ ...draft, name: e.target.value })} readOnly={busy} required /></label>
        <label>Description<textarea name="description" value={draft.description} minLength={10} maxLength={1500}
          onChange={e => setDraft({ ...draft, description: e.target.value })} readOnly={busy} required /></label>
        {feedbackFor('register')}
        <div className="work-actions"><button className="primary-btn" disabled={disabled}>Submit for review</button></div>
      </form>
    </article>
  </section>
}

function RoleOptions() {
  return <><option value="member">Member</option><option value="organizer">Organizer</option></>
}
