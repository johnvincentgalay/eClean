// Redirects are never taken from an email, form field or "next" parameter.
const production = 'https://eclean.johnvincent-galay.workers.dev'
export function recoveryDestination(origin) {
  if (origin === production || /^http:\/\/(127\.0\.0\.1|localhost):(4174|5173)$/.test(origin)) {
    return origin + '/?reset=1'
  }
  return null
}

// Supabase JS currently uses the implicit email flow. A query marker survives
// both the success and error fragments. Never borrow a regular signed-in session.
export function recoveryCallback(href) {
  const url = new URL(href)
  const params = new URLSearchParams(url.hash.slice(1))
  if (url.searchParams.get('reset') !== '1' && params.get('type') !== 'recovery' &&
      !params.has('error_code') && !params.has('error')) return null
  const access_token = params.get('access_token')
  const refresh_token = params.get('refresh_token')
  const valid = recoveryDestination(url.origin) && params.get('type') === 'recovery' &&
    !params.has('error') && !params.has('error_code') && access_token && refresh_token
  return { credentials: valid ? { access_token, refresh_token } : null }
}

export function passwordProblem(password, confirmation) {
  if (password.trim().length < 8) return 'Use at least 8 characters, excluding spaces at the ends.'
  if (password !== confirmation) return 'The passwords do not match. Enter the same password twice.'
  return ''
}
