import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import EventWorkspace from './EventWorkspace.jsx'
import Participation from './Participation.jsx'
import AdminDashboard, { Metrics } from './Dashboards.jsx'
import WorkspaceNav, { useWorkspaceNavigation } from './WorkspaceNav.jsx'

export default function Account() {
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setReady(true)
    })
    return () => subscription.unsubscribe()
  }, [])
  async function signOut() {
    setError('')
    const { error } = await supabase.auth.signOut()
    if (error) setError('Could not sign out. Please try again.')
  }
  return <section id="account" className="section workspace">
    <div className="section-heading"><div><p className="eyebrow">YOUR ECLEAN ACCOUNT</p><h2>Community workspace</h2></div>{session && <button type="button" className="secondary-btn" onClick={signOut}>Sign out</button>}</div>
    {error && <p role="alert">{error}</p>}
    {!supabase ? <p className="notice">Account features require a configured development Supabase project. The public examples remain available below.</p> : !ready ? <p role="status">Checking your session…</p> : session ? <Workspace key={session.user.id} user={session.user} /> : <AuthForm />}
  </section>
}

function AuthForm() {
  const [signup, setSignup] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function submit(e) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true); setMessage('')
    try {
      const credentials = { email: String(form.get('email')).trim(), password: String(form.get('password')) }
      const result = signup ? await supabase.auth.signUp(credentials) : await supabase.auth.signInWithPassword(credentials)
      if (result.error) throw result.error
      if (signup && !result.data.session) setMessage('Check your email for a confirmation link before signing in.')
    } catch (err) { setMessage(err.message || 'Unable to complete the request.') }
    finally { setBusy(false) }
  }
  return <div className="work-card auth-card">
    <h3>{signup ? 'Create an individual account' : 'Sign in'}</h3>
    <p>Use an individual account to volunteer or register an organization.</p>
    <form onSubmit={submit} className="work-form">
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Password<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined} required /></label>
      <button className="primary-btn" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
    </form>
    <button className="secondary-btn" disabled={busy} onClick={() => { setSignup(!signup); setMessage('') }}>{signup ? 'Already registered? Sign in' : 'New to eClean? Create an account'}</button>
    {message && <p role="status">{message}</p>}
  </div>
}
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function Workspace({ user }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const results = await Promise.all([
          supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle(),
          supabase.from('organizations').select('id,name,description,created_by,review_status').order('created_at',{ascending:false}),
          supabase.from('organization_members').select('organization_id,user_id,role'),
          supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle()
        ])
        const failed = results.find(r => r.error)
        if (failed) throw failed.error
        if (active) { setData({ profile: results[0].data, orgs: results[1].data, members: results[2].data, admin: !!results[3].data }); setError('') }
      } catch (err) { if (active) setError(err.message || 'Unable to load workspace.') }
    }
    load()
    return () => { active = false }
  }, [user.id, revision])
  async function mutate(operation, success) {
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await operation()
      if (result.error) throw result.error
      setMessage(success); setRevision(v => v + 1)
    } catch (err) { setError(err.message || 'Unable to complete the request.') }
    finally { setBusy(false) }
  }
  function profileSubmit(e) {
    e.preventDefault()
    const name = String(new FormData(e.currentTarget).get('name')).trim()
    mutate(() => data.profile ? supabase.from('profiles').update({display_name:name}).eq('id',user.id).select('id').single() : supabase.from('profiles').insert({display_name:name}).select('id').single(), 'Profile saved.')
  }
  function orgSubmit(e) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    mutate(() => supabase.from('organizations').insert({name:String(form.get('name')).trim(),description:String(form.get('description')).trim()}).select('id').single(), 'Organization submitted for administrator review.')
  }
  function addMember(e, id) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const member = String(form.get('member')).trim()
    if (!uuidPattern.test(member) || member === user.id) { setError('Enter another individual’s valid account ID.'); return }
    mutate(() => supabase.from('organization_members').insert({organization_id:id,user_id:member,role:String(form.get('role'))}).select('user_id').single(), 'Member added.')
  }
  function removeMember(row) {
    mutate(() => supabase.from('organization_members').delete().eq('organization_id',row.organization_id).eq('user_id',row.user_id).select('user_id').single(), 'Membership removed.')
  }
  const organizer=!!data?.orgs.some(o=>o.review_status==='approved'&&(o.created_by===user.id||data.members.some(m=>m.organization_id===o.id&&m.user_id===user.id&&m.role==='organizer')))
  const {sections,active}=useWorkspaceNavigation(organizer,!!data?.admin,!!data)
  if (!data) return <><p role="status">{error ? 'Workspace unavailable.' : 'Loading workspace…'}</p>{error && <p role="alert">{error}</p>}<button className="secondary-btn" onClick={() => setRevision(v => v+1)}>Retry</button></>
  const owned = data.orgs.filter(o => o.created_by === user.id)
  const joined = data.members.filter(m => m.user_id === user.id)
  return <>
    {error && <p role="alert" className="work-message">{error}</p>}
    {message && <p role="status" className="work-message">{message}</p>}
    <div className="workspace-layout">
      <WorkspaceNav sections={sections} active={active}/>
      <div className="workspace-content" id="workspace-panel">
        <a className="workspace-return secondary-btn" href="#account">Back to workspace overview</a>
        <section id="workspace-overview" hidden={active!=='workspace-overview'} aria-label="Volunteer overview">
          <div className="panel-heading"><p className="eyebrow">YOUR OVERVIEW</p><h2>{data.profile?.display_name?'Welcome, '+data.profile.display_name:'Welcome to eClean'}</h2><p>Manage your environmental activities and see your confirmed participation.</p></div>
          {!data.profile&&<p className="notice">Complete your individual profile before registering for an event. <a href="#profile-workspace">Set up your profile</a></p>}
          <Metrics scope="volunteer" revision={revision}/>
          <div className="quick-actions"><a className="primary-btn" href="#events">Find an activity</a><a className="secondary-btn" href="#participation">View my registrations</a><a className="secondary-btn" href="#profile-workspace">Manage organizations</a></div>
        </section>
        <section hidden={active!=='profile-workspace'} aria-label="Profile and organizations">
        <div className="panel-heading"><h2>Profile &amp; organizations</h2><p>Manage your individual account and organization memberships.</p></div>
    <div id="profile-workspace" className="work-grid">
      <article className="work-card"><h3>Individual profile</h3><p>Signed in as {user.email}</p><p className="account-id">Account ID: <code>{user.id}</code></p><p>Share this ID only with an organization you agree to join.</p>
        <form className="work-form" onSubmit={profileSubmit}><label>Display name<input name="name" defaultValue={data.profile?.display_name || ''} minLength={2} maxLength={100} required /></label><button className="primary-btn" disabled={busy}>Save profile</button></form>
      </article>
      <article className="work-card"><h3>Register an organization</h3><p>Any organization may apply. An administrator must approve it before member management is available.</p>
        <form className="work-form" onSubmit={orgSubmit}><label>Organization name<input name="name" minLength={2} maxLength={120} required /></label><label>Description<textarea name="description" minLength={10} maxLength={1500} required /></label><button className="primary-btn" disabled={busy}>Submit for review</button></form>
      </article>
    </div>
    <h3 className="work-heading">Organizations you own</h3>
    {!owned.length && <p>No organizations registered yet.</p>}
    {owned.map(org => <article className="work-card" key={org.id}><div className="section-heading"><h3>{org.name}</h3><span className="tag">{org.review_status}</span></div><p>{org.description}</p>
      {org.review_status === 'approved' && <>
        <form className="work-form" onSubmit={e => addMember(e,org.id)}><label>Consenting member's account ID<input name="member" required /></label><label>Role<select name="role"><option value="member">Member</option><option value="organizer">Organizer</option></select></label><button className="primary-btn" disabled={busy}>Add member</button></form>
        {data.members.filter(m => m.organization_id === org.id).map(m => <div className="member-row" key={m.user_id}><code>{m.user_id}</code><label>Role<select value={m.role} disabled={busy} onChange={e => { const role=e.target.value; mutate(() => supabase.from('organization_members').update({role}).eq('organization_id',org.id).eq('user_id',m.user_id).select('user_id').single(),'Role updated.') }}><option value="member">Member</option><option value="organizer">Organizer</option></select></label><button className="secondary-btn" disabled={busy} onClick={() => removeMember(m)}>Remove</button></div>)}
      </>}
    </article>)}
    <h3 className="work-heading">Organizations you joined</h3>
    {!joined.length && <p>No memberships yet. You will not need to join an organization to register for its public events.</p>}
    {joined.map(m => <article className="work-card" key={m.organization_id}><h3>{data.orgs.find(o=>o.id===m.organization_id)?.name || 'Organization'}</h3><p>{m.role}</p><button className="secondary-btn" disabled={busy} onClick={() => removeMember(m)}>Leave organization</button></article>)}
        </section>
        {active==='participation'&&<Participation user={user}/>}
        {active==='event-workspace'&&organizer&&<EventWorkspace organizations={data.orgs} memberships={data.members} user={user}/>}
        {active==='admin-workspace'&&data.admin&&<AdminDashboard onReview={()=>setRevision(v=>v+1)}/>}
      </div>
    </div>
  </>
}
