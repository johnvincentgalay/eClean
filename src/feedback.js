import { supabase } from './supabase.js'

// Keep the current nine-migration client usable without probing absent tables.
export const shareCorrections = import.meta.env.VITE_ENABLE_HOST_FEEDBACK === 'true'
export const locationUploads = shareCorrections && import.meta.env.VITE_ENABLE_LOCATION_EVIDENCE === 'true'

export async function withFeedback(rows, type, signal) {
  if (!shareCorrections) return rows
  const ids = rows.filter(row => row.review_status === 'rejected').map(row => row.id)
  const notes = new Map()
  for (let i = 0; i < ids.length; i += 100) {
    const batch = ids.slice(i, i + 100)
    const { data, error } = await supabase.from('submission_feedback').select('target_id,reason')
      .eq('target_type', type).in('target_id', batch).abortSignal(signal)
    if (error) batch.forEach(id => notes.set(id, 'Unable to load the correction. Refresh to try again.'))
    else data.forEach(row => notes.set(row.target_id, row.reason))
  }
  return rows.map(row => ({ ...row, correction: notes.get(row.id) }))
}

export async function markOwnSuggestions(rows, signal) {
  if (!shareCorrections || !rows.length) return rows
  const { data, error } = await supabase.rpc('my_suggestions', { p_ids: rows.map(row => row.id) }).abortSignal(signal)
  if (error) throw error
  const mine = new Set(data)
  return rows.map(row => ({ ...row, own: mine.has(row.id) }))
}
