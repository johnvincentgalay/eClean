import { useEffect } from 'react'
import Icon from './Icon.jsx'
import { availableSections, resolveSection } from './workspace-navigation.js'

export function useWorkspaceNavigation(admin, ready, hash) {
  const sections = availableSections({ admin })
  const active = resolveSection(hash, sections)
  useEffect(() => {
    if (!ready || hash === '#account' || hash === '#signup') return
    const panel = document.getElementById('workspace-panel')
    if (panel) {
      panel.tabIndex = -1
      panel.focus({ preventScroll: true })
      if (window.matchMedia('(max-width: 850px)').matches) panel.scrollIntoView({ block: 'start' })
    }
  }, [hash, ready])
  return { sections, active }
}

export default function WorkspaceNav({ sections, active }) {
  return <nav className="workspace-sidebar" aria-label="Workspace navigation">
    {sections.map(section =>
      <a key={section.id} href={'#' + section.id} aria-current={active === section.id ? 'page' : undefined}>
        <Icon name={section.icon} size={19} />{section.label}
      </a>
    )}
  </nav>
}
