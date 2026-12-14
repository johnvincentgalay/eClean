// Auth and database errors can include identifiers or implementation details.
// Only show messages that describe a safe next step.
export function authMessage(error) {
  if (error?.status === 429) return 'Too many requests. Wait a few minutes before trying again.'
  switch (error?.code) {
    case 'user_not_found':
    case 'invalid_credentials':
      return 'Check your email and password, then try again.'
    case 'email_not_confirmed':
      return 'Confirm your email before signing in. Check your inbox and spam folder for the link.'
    case 'email_address_invalid':
      return 'Enter a valid email address.'
    case 'weak_password':
      return 'Choose a longer, less common password with letters, numbers and symbols.'
    case 'email_exists':
    case 'user_already_exists':
      return 'Check your inbox for a confirmation link. If you already have an account, sign in.'
    case 'signup_disabled':
    case 'email_provider_disabled':
      return 'Account registration is unavailable right now. Try again later.'
    default:
      return 'We could not complete your request. Check your connection and try again.'
  }
}

export function workspaceMessage(error) {
  switch (error?.code) {
    case '23503':
      return 'Check the account ID with the person who shared it, then try again.'
    case '23505':
      return 'This record already exists. Refresh to see the current details.'
    case '42501':
    case 'PGRST116':
      return 'Your access or this record may have changed. Refresh and try again.'
    case 'PGRST301':
    case 'PGRST303':
      return 'Your session may have ended. Sign in again to continue.'
    default:
      return 'We could not save these changes. Check your connection and try again.'
  }
}

const accountId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function validateMember(form, ownerId, members) {
  const user_id = String(form.get('member') || '').trim().toLowerCase()
  const role = form.get('role')
  if (!accountId.test(user_id)) return { error: 'Paste the complete account ID from the person’s profile.' }
  if (user_id === ownerId.toLowerCase()) return { error: 'As the owner, you already manage this organization.' }
  if (members.some(m => m.user_id === user_id)) return { error: 'This person is already a member.' }
  if (!['member', 'organizer'].includes(role)) return { error: 'Select a member or organizer role.' }
  if (!form.has('consent')) return { error: 'Ask the person to agree to the selected role first.' }
  return { user_id, role }
}
