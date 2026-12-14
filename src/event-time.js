// Form input is a Manila local datetime, regardless of browser timezone.
export function manilaInstant(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error('Enter a valid date and time.')
  const date = new Date(value + ':00+08:00')
  if (!Number.isFinite(date.getTime())) throw new Error('Enter a valid date and time.')
  return date.toISOString()
}
const formatter = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short'
})

export function displayManila(value) {
  const date = new Date(value)
  return value && Number.isFinite(date.getTime()) ? formatter.format(date) : 'Date unavailable'
}
