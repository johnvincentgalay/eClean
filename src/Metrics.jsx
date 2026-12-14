import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import { supabase } from './supabase.js'
import { serviceTime, csvCell } from './records.js'

const metrics = {
  organizations: ['Approved organizations', 'users'],
  pending_organizations: ['Organizations awaiting review', 'users'],
  pending_events: ['Events awaiting review', 'calendar'],
  pending_suggestions: ['Suggestions awaiting review', 'pin'],
  completed_events: ['Completed activities', 'check'],
  registered_participations: ['Active registrations', 'users'],
  confirmed_minutes: ['Confirmed service time', 'clock'],
  upcoming_events: ['Upcoming activities', 'calendar'],
  certificates: ['Certificates', 'award']
}

export function useMetrics(scope, orgId, revision) {
  const [state, setState] = useState({ data: null, error: false })
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    if (scope === 'admin') return // The review queue drives its own refresh.
    const changed = () => setRefresh(n => n + 1)
    window.addEventListener('eclean-events-changed', changed)
    window.addEventListener('eclean-participation-changed', changed)
    return () => {
      window.removeEventListener('eclean-events-changed', changed)
      window.removeEventListener('eclean-participation-changed', changed)
    }
  }, [scope])
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      const { data, error } = await supabase.rpc('dashboard_metrics', { p_scope: scope, p_org: orgId })
        .abortSignal(controller.signal)
      if (error) throw error
      if (!controller.signal.aborted) setState({ data, error: false })
    }
    setState({ data: null, error: false })
    load().catch(() => { if (!controller.signal.aborted) setState({ data: null, error: true }) })
    return () => controller.abort()
  }, [scope, orgId, revision, refresh])
  return { ...state, retry: () => setRefresh(n => n + 1) }
}

export function MetricSummary({ scope, state }) {
  if (state.error) return <div className="work-message" role="alert">
    Dashboard totals are unavailable. <button className="secondary-btn" onClick={state.retry}>Retry totals</button>
  </div>
  if (!state.data) return <p className="notice" role="status">Loading dashboard totals…</p>

  const keys = Object.keys(metrics).filter(key => state.data[key] != null)
  // Administrator queue controls display the corresponding pending counts.
  const visible = keys.filter(key => scope !== 'admin' || !key.startsWith('pending_'))
  const value = key => key === 'confirmed_minutes' ? serviceTime(state.data[key]) : state.data[key]
  function download() {
    const rows = [['Metric', 'Value'], ...keys.map(key => [metrics[key][0], value(key)])]
    const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'eclean-' + scope + '-summary.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <div className="metric-summary">
    <div className="section-heading">
      {scope === 'organization' ? <h4>Activity summary</h4>
        : <h3>{scope === 'admin' ? 'Platform summary' : 'Your participation'}</h3>}
      <button className="text-btn" onClick={download}><Icon name="download" size={18}/>Download summary CSV</button>
    </div>
    <dl className="metric-grid">
      {visible.map(key => <div className="metric-card" key={key}>
        <dt><span className="metric-icon"><Icon name={metrics[key][1]} size={18}/></span>{metrics[key][0]}</dt>
        <dd>{value(key).toLocaleString('en-PH')}</dd>
      </div>)}
    </dl>
  </div>
}

export function Metrics({ scope, orgId = null, revision = 0 }) {
  const state = useMetrics(scope, orgId, revision)
  return <MetricSummary scope={scope} state={state}/>
}
