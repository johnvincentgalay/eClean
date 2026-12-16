import { useEffect, useState } from 'react'
import { recovery, supabase } from './supabase.js'
import { passwordProblem, recoveryDestination } from './recovery.js'
import { authMessage } from './account-helpers.js'

export function ForgotPassword() {
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const redirectTo = recoveryDestination(window.location.origin)

  async function request(e) {
    e.preventDefault()
    if (busy || !redirectTo) return
    const email = e.currentTarget.elements.email.value.trim()
    setBusy(true)
    setError('')
    try {
      const result = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
      // Account-specific errors must look the same as successful delivery.
      if (result.error && result.error.code !== 'over_email_send_rate_limit' &&
          (result.error.status === 429 || !result.error.status || result.error.status >= 500)) {
        throw result.error
      }
      setSent(true)
    } catch (err) {
      setError(authMessage(err))
    } finally { setBusy(false) }
  }

  return <section className="work-card auth-card">
    <h1>Forgot password?</h1>
    {!redirectTo ? <p className="notice">For your security, request a reset from the <a href="https://eclean.johnvincent-galay.workers.dev/#forgot-password">official eClean site</a>.</p>
      : sent ? <p role="status" className="work-message">If an account matches that email, check your inbox and spam folder for a reset link. Use only the newest link.</p>
      : <form className="work-form" onSubmit={request} aria-busy={busy}>
        <p>Enter the email you used to join eClean. We’ll send instructions for choosing a new password.</p>
        <label>Email<input name="email" type="email" autoComplete="email" readOnly={busy} required /></label>
        {error && <p className="work-message" role="alert">{error}</p>}
        <button className="primary-btn" disabled={busy}>{busy ? 'Requesting link…' : 'Send reset link'}</button>
      </form>}
    <a className="secondary-btn" href="#account">Back to sign in</a>
  </section>
}

export default function ResetPassword() {
  const [session, setSession] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [show, setShow] = useState(false)
  useEffect(() => {
    document.title = 'Reset password | eClean'
    recovery.then(setSession)
  }, [])

  async function submit(e) {
    e.preventDefault()
    if (busy || !session) return
    const { password, confirmation } = e.currentTarget.elements
    const problem = passwordProblem(password.value, confirmation.value)
    if (problem) {
      setError(problem)
      if (password.value.trim().length < 8) password.focus()
      else confirmation.focus()
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await session.auth.updateUser({ password: password.value })
      if (result.error) throw result.error
      setDone(true)
      setSession(null)
      // In-memory only. Never sign out an unrelated account on this device.
      await session.auth.signOut({ scope: 'local' }).catch(() => {})
    } catch (err) {
      if ([401,403].includes(err.status) || ['session_not_found','session_expired','bad_jwt'].includes(err.code)) setSession(null)
      else setError(err.code === 'same_password' ? 'Choose a different password from your previous one.' : authMessage(err))
    } finally { setBusy(false) }
  }

  return <main className="shell workspace-page">
    <section className="work-card auth-card">
      <p className="eyebrow">eClean · Account recovery</p>
      <h1>{done ? 'Password changed' : session === null ? 'Email link unavailable' : 'Reset password'}</h1>
      {done ? <p className="work-message" role="status">Your new password is ready. Sign in again to continue.</p>
        : session === undefined ? <p role="status">Checking your link…</p>
        : !session ? <>
          <p role="alert" className="work-message">This email link is invalid, expired or already used.</p>
          <p>For account confirmation, go back to sign in. If your email still needs confirmation, choose <strong>Resend confirmation email</strong> after signing in.</p>
          <a className="primary-btn" href="/#forgot-password">Request a password reset</a>
        </> : <form className="work-form" onSubmit={submit} aria-busy={busy}>
          <p>Change the password for <strong>{session.email}</strong>. Only continue if this is your account.</p>
          <label>New password<input name="password" type={show ? 'text' : 'password'} autoComplete="new-password" aria-describedby="reset-hint" required minLength={8} readOnly={busy}/></label>
          <p id="reset-hint" className="field-help">Use at least 8 characters. Choose a unique password.</p>
          <label>Confirm new password<input name="confirmation" type={show ? 'text' : 'password'} autoComplete="new-password" required readOnly={busy}/></label>
          <label className="check-line"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)}/>Show passwords</label>
          {error && <p className="work-message" role="alert">{error}</p>}
          <button className="primary-btn" disabled={busy}>{busy ? 'Saving password…' : 'Save new password'}</button>
        </form>}
      <a className="secondary-btn" href="/#account">Back to sign in</a>
    </section>
  </main>
}
