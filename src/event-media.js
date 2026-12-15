import { safePhotoUrl } from './records.js'

export const evidenceBucket = 'eclean-event-evidence'
export const evidenceTypes = ['image/jpeg', 'image/png', 'image/webp']
export const evidenceLimit = 5 * 1024 * 1024
export const photoSlots = ['before', 'after']

export function photoPath(eventId, slot) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(eventId) || !photoSlots.includes(slot)) {
    throw new Error('Invalid activity photo slot.')
  }
  return eventId + '/' + slot
}

export async function validatePhoto(file) {
  if (!file || !evidenceTypes.includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP image.')
  if (!file.size || file.size > evidenceLimit) throw new Error('Choose a non-empty photo of up to 5 MiB.')
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const starts = (...expected) => expected.every((value, index) => value === bytes[index])
  const matches = {
    'image/jpeg': starts(0xff, 0xd8, 0xff),
    'image/png': starts(0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10),
    'image/webp': starts(82, 73, 70, 70) && String.fromCharCode(...bytes.slice(8)) === 'WEBP'
  }
  if (!matches[file.type]) throw new Error('The file does not match its image type. Choose a different photo.')
  return file
}

// Decode and export pixels only. Never send the source file, filename or EXIF data.
export async function preparePhoto(file) {
  await validatePhoto(file)
  let image
  try {
    image = await createImageBitmap(file)
  } catch {
    throw new Error('Unable to read this image. Try a different photo or a smaller file.')
  }
  try {
    const scale = Math.min(1, 2048 / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Unable to prepare this photo on your device.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    return validatePhoto(blob)
  } finally {
    image.close()
  }
}

export function completionArgs(eventId, form, drafts = []) {
  let summary = String(form.get('summary') || '').trim()
  if (summary.length < 10 || summary.length > 2000) throw new Error('Describe the outcome in 10 to 2,000 characters.')
  // Keep the existing RPC and legacy free text. Never coerce an unknown amount to zero.
  const quantity = String(form.get('waste_amount') || '').trim()
  const basis = form.get('waste_basis')
  const handover = String(form.get('handover') || '').trim()
  if (quantity && !['Measured', 'Estimated'].includes(basis)) {
    throw new Error('Choose Measured or Estimated for the waste amount.')
  }
  if (basis && !quantity) throw new Error('Enter the waste amount and unit, or choose Not recorded.')
  if (quantity || handover) {
    summary += '\n\nWaste collected · ' + (quantity ? basis + ' · ' + quantity : 'Not recorded')
    summary += '\nHandover · ' + (handover || 'Not recorded')
  }
  if (summary.length > 2000) throw new Error('Shorten the outcome and waste details to fit the 2,000 character report.')
  const urls = {}
  for (const slot of photoSlots) {
    if (form.get(slot + '_file')?.size) throw new Error('Upload or clear your selected photo before completing the event.')
    const link = String(form.get(slot) || '').trim()
    if (link && drafts.includes(slot)) throw new Error('Choose one photo per slot. Remove the draft or clear its link.')
    const url = link ? safePhotoUrl(link) : null
    if (link && (!url || url.length > 2000)) throw new Error('Use a valid HTTPS photo link without login details.')
    urls[slot] = url
  }
  const hasPhotos = Boolean(drafts.length || urls.before || urls.after)
  if (hasPhotos && !form.has('consent')) throw new Error('Confirm permission to share photos with registered volunteers first.')
  return {
    p_event: eventId, p_summary: summary, p_before: urls.before, p_after: urls.after,
    p_consent: hasPhotos, p_issue_certificates: form.has('certificates')
  }
}
