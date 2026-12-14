// Supabase limits a single response to fewer rows than an event can hold.
// Use a stable tie-breaker when volunteers share the same display name.
export async function registrationRows(client, eventId, { signal, includeAttendance = false } = {}) {
  const columns = 'id,volunteer_name,status,created_at' +
    (includeAttendance ? ',attendance(status,service_minutes)' : '')
  const rows = []
  const pageSize = 500
  while (true) {
    let query = client.from('event_registrations')
      .select(columns, { count: 'exact' })
      .eq('event_id', eventId)
      .order('volunteer_name').order('id')
      .range(rows.length, rows.length + pageSize - 1)
    if (signal) query = query.abortSignal(signal)
    const { data, error, count } = await query
    if (error) throw error
    rows.push(...data)
    if (!data.length || (count == null ? data.length < pageSize : rows.length >= count)) return rows
  }
}
