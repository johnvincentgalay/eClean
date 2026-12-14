import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { availableSections, resolveSection } from './workspace-navigation.js'

function focusPanel() {
  const panel = document.getElementById('workspace-panel')
  panel?.focus({ preventScroll: true })
  // Keep the section switcher in view on small screens.
  window.scrollTo(0, 0)
}

export function useWorkspaceNavigation(admin, ready, hash) {
  const sections = availableSections({ admin })
  const active = resolveSection(hash, sections)
  useEffect(() => {
    if (ready) focusPanel()
  }, [hash, ready])
  return { sections, active }
}

export default function WorkspaceNav({ sections, active, create, signOut, signingOut }) {
  const [open, setOpen] = useState(false)
  const toggle = useRef(null)
  const current = sections.find(section => section.id === active)
  useEffect(() => setOpen(false), [active, create])

  return <nav className="workspace-sidebar" aria-label="Workspace navigation"
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
    onKeyDown={e => {
      if (open && e.key === 'Escape') {
        setOpen(false)
        toggle.current.focus()
      }
    }}>
    <span className="sidebar-caption">Workspace</span>
    <button ref={toggle} className="section-switch" aria-expanded={open} aria-controls="section-links"
      aria-label={'Workspace sections, current section ' + (create ? 'Create an event' : current.label)}
      onClick={() => setOpen(!open)}>
      <Icon name={current.icon} size={20}/>{create ? 'Create an event' : current.label}
      <Icon name="chevron" size={18}/>
    </button>
    <div id="section-links" className={open ? 'expanded' : ''}>
      {sections.map(section =>
        <a key={section.id} href={'#' + section.id}
          aria-current={active === section.id ? 'page' : undefined}
          onClick={e => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            setOpen(false)
            if (window.location.hash === '#' + section.id) focusPanel()
          }}>
          <Icon name={section.icon} size={20}/>{section.label}
        </a>
      )}
      <button className="sidebar-signout" disabled={signingOut} onClick={signOut}>
        <Icon name="signout" size={20}/>{signingOut ? 'Signing out…' : 'Sign out'}
      </button>
    </div>
  </nav>
}
