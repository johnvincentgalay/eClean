// Use an explicit count as a project can cap results below the requested page
// size. Callers provide a fresh, consistently ordered query for each range.
export async function collectRows(query, signal) {
  let offset = 0
  const rows = new Map()
  while (true) {
    signal?.throwIfAborted()
    const { data, count, error } = await query().range(offset, offset + 499).abortSignal(signal)
    if (error) throw error
    for (const row of data) rows.set(row.id, row)
    offset += data.length
    if (!data.length || (count == null ? data.length < 500 : offset >= count)) break
  }
  return [...rows.values()]
}

export async function activityMessages(client, table, columns, ids, signal) {
  const rows = []
  // Keep PostgREST filter URLs below common request-line limits.
  for (let i = 0; i < ids.length; i += 80) {
    rows.push(...await collectRows(() => client.from(table).select(columns, { count:'exact' })
      .in('event_id', ids.slice(i,i+80)).order('created_at', {ascending:false}).order('id'), signal))
  }
  return rows
}
