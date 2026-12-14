// The database enforces reviewer permissions. Avoid offering an invalid decision in the UI.
export function eventConflict(event, userId, managed) {
  return event.creator_id === userId || managed.some(org => org.id === event.organization_id)
}

export const suggestionFlags = ['Duplicate', 'Misleading', 'Potential hazard', 'Privacy concern']

// Preserve compatibility with the existing review_history.note column.
export function reviewNote(decision, text, flag = '') {
  const reason = text.trim()
  if (decision === 'rejected' && reason.replace(/\s/g, '').length < 3) {
    throw new Error('Give a reason for rejection. Explain what needs to change.')
  }
  const note = flag ? ('[' + flag + '] ' + reason).trim() : reason
  if (note.length > 1000) throw new Error('Shorten the note to 1,000 characters including the flag.')
  return note
}
