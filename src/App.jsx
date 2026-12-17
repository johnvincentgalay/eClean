import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import Directory from './Directory.jsx'
import { isWorkspace } from './workspace-navigation.js'
import { useSession } from './useSession.js'

const Account = lazy(() => import('./Account.jsx'))
const links = [['#main', 'Home'], ['#events', 'Explore activities'], ['#organizers', 'For organizers']]

function Header({ hash, user }) {
  const [open, setOpen] = useState(false)
  const toggle = useRef(null)
  const current = isWorkspace(hash) ? '#account' : hash.startsWith('#activity/') ? '#events' : hash || '#main'
  const nav = [...links, ...(user ? [['#account', 'My workspace']] : [['#account', 'Sign in'], ['#signup', 'Create account']])]
  useEffect(() => setOpen(false), [hash])
  return <header className="site-header"
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
    onKeyDown={e => {
      if (open && e.key === 'Escape') { setOpen(false); toggle.current.focus() }
    }}>
    <div className="shell nav">
      <a className="brand" href="#main" aria-label="eClean home" onClick={() => setOpen(false)}>
        <span className="brand-mark"><Icon name="leaf" size={26}/></span>eClean
      </a>
      <button className="menu-toggle secondary-btn" ref={toggle} aria-expanded={open} aria-controls="navigation"
        onClick={() => setOpen(!open)}><Icon name={open ? 'close' : 'menu'} size={20}/>{open ? 'Close' : 'Menu'}</button>
      <nav id="navigation" aria-label="Main navigation" className={open ? 'expanded' : ''}>
        {nav.map(([href, label], i) => <a key={href} href={href}
          aria-current={(hash === '#signup' && !user ? '#signup' : current) === href ? 'page' : undefined}
          className={(i === nav.length - 1 ? 'primary-btn' : '') + (i === 3 ? ' account-link' : '')}
          onClick={() => setOpen(false)}>
          {label}{i === nav.length - 1 && <Icon name="arrow" size={17}/>}
        </a>)}
      </nav>
    </div>
  </header>
}

function Welcome() {
  return <section className="hero" aria-label="Welcome to eClean">
    <div className="hero-copy">
      <p className="eyebrow"><Icon name="pin" size={17}/>Iligan City, Philippines</p>
      <h1>Small actions.<br/><span>Cleaner communities.</span></h1>
      <p className="intro">Find a cleanup, plant trees or organize an activity with your neighbors in Iligan City.</p>
      <div className="hero-actions">
        <a className="primary-btn" href="#events">Explore activities <Icon name="arrow" size={18}/></a>
        <a className="secondary-btn" href="#event-create"><Icon name="plus" size={18}/>Host an activity</a>
      </div>
    </div>
    <img className="hero-art" alt="" src="/images/eclean-hero-landscape.webp" width="1672" height="941"
      fetchPriority="high" onError={event => { event.currentTarget.hidden = true }} />
  </section>
}

function Organizers() {
  const steps = [
    ['users', 'Choose a host', 'Use your own account or an approved organization you own or manage. Volunteers can join without membership.'],
    ['shield', 'Prepare a safe plan', 'Confirm site permission, supervision and first aid. Plan for weather, accessibility, consent, protective equipment and responsible waste handover where needed.'],
    ['calendar', 'Submit for review', 'An administrator reviews your submission before it appears publicly. Approval is a platform decision. Site permission and safety remain your responsibility.'],
    ['file', 'Coordinate and document', 'Share updates with your volunteers. A new schedule needs review again. After the event, confirm attendance and publish your outcome report.']
  ]
  return <section className="organizer-info">
    <p className="eyebrow">For organizers</p><h1>Host an activity in Iligan City</h1>
    <ol className="steps">{steps.map(([icon, title, description]) => <li key={title}>
      <Icon name={icon} size={25}/><div><h2>{title}</h2><p>{description}</p></div>
    </li>)}</ol>
    <div className="work-actions"><a className="primary-btn" href="#event-create">Create an event <Icon name="arrow" size={18}/></a>
      <a className="secondary-btn" href="#organizations-workspace">Manage organizations</a></div>
  </section>
}

export default function App() {
  const auth = useSession()
  const [hash, setHash] = useState(() => window.location.hash)
  const [filters, setFilters] = useState({ query: '', category: 'All activities', status: 'Upcoming' })
  const destination = useRef(null)
  const workspace = isWorkspace(hash)
  const details = hash.startsWith('#activity/')
  const home = !workspace && !details && !['#organizers', '#events'].includes(hash)
  useEffect(() => {
    const update = () => {
      const next = window.location.hash
      if (isWorkspace(hash) && ['#events', '#main', ''].includes(next)) {
        setFilters({ query: '', category: 'All activities', status: 'Upcoming' })
      }
      setHash(next)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [hash])
  useEffect(() => {
    const main = document.getElementById('main')
    if (hash && !(workspace && document.getElementById('workspace-panel'))) main?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    document.title = (workspace ? 'Workspace' : details ? 'Activity details' : home ? 'Environmental activities in Iligan City'
      : hash === '#organizers' ? 'For organizers' : 'Explore activities') + ' | eClean'
  }, [hash, workspace, details, home])

  // Restore only app-owned destinations, never an external redirect parameter.
  useEffect(() => {
    if (!workspace) { destination.current = null; return }
    if (!auth.ready) return
    if (!auth.user && !['#account', '#signup', '#forgot-password'].includes(hash)) destination.current = hash
    // A direct workspace sign-in already landed on its destination.
    if (auth.user && destination.current === hash) destination.current = null
    if (auth.user && destination.current && ['#account', '#signup', '#forgot-password'].includes(hash)) {
      window.location.replace(destination.current)
      destination.current = null
    }
  }, [hash, workspace, auth.ready, auth.user])
  function returnToActivity() {
    if (destination.current?.startsWith('#activity/')) window.location.hash = destination.current
  }
  return <>
    <a className="skip" href="#main" onClick={e => {
      if (!home) {
        e.preventDefault()
        const content = document.getElementById('workspace-panel') || document.getElementById('main')
        content.focus()
      }
    }}>Skip to content</a>
    <Header hash={hash} user={auth.user}/>
    <main id="main" tabIndex={-1} className={'shell ' + (workspace ? 'workspace-page' : 'public-page')}>
      {workspace ? <Suspense fallback={<p role="status">Opening workspace…</p>}>
        <Account {...auth} hash={hash} onProfileSaved={returnToActivity}/>
      </Suspense> : hash === '#organizers' ? <Organizers/> : <>
        {home && <Welcome/>}
        <Directory home={home} id={details ? hash.slice(10) : null} filters={filters} setFilters={setFilters}
          user={auth.user} ready={auth.ready} remember={() => { destination.current = hash }}/>
      </>}
    </main>
    <footer className="site-footer"><div className="shell footer-layout">
      <p><strong>eClean</strong> · Academic prototype for Iligan City</p>
      <nav aria-label="Footer navigation"><a href="#events">Activities</a><a href="#organizers">For organizers</a><a href="#account">Workspace</a></nav>
    </div></footer>
  </>
}
