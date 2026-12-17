// Compatible with databases through 09 until candidate 13 is installed.
export const documentsEnabled = import.meta.env?.VITE_ENABLE_EVENT_DOCUMENTS === 'true'
export const documentColumns = documentsEnabled ? ',event_documents(kind,media_type,byte_count)' : ''
export const documentKinds = {
  proposal: 'Event proposal',
  permission: 'Site or barangay permission',
  supporting: 'Other supporting document'
}
export const documentTypes = {
  'application/pdf': { extension: 'pdf', signature: [37, 80, 68, 70, 45] },
  'image/jpeg': { extension: 'jpg', signature: [255, 216, 255] },
  'image/png': { extension: 'png', signature: [137, 80, 78, 71, 13, 10, 26, 10] }
}

export function documentIssue(file) {
  if (!file?.size || file.size > 2 * 1024 * 1024) return 'Choose a non-empty file up to 2 MiB.'
  if (!Object.hasOwn(documentTypes, file.type)) return 'Choose a PDF, JPEG or PNG file.'
  return ''
}

// Keep filenames and files out of the public event, tab storage and URLs.
export async function encodeDocuments(files) {
  const entries = Object.entries(files)
  if (!entries.length) throw new Error('Attach at least one hosting document.')
  return Promise.all(entries.map(async ([kind, file]) => {
    if (!Object.hasOwn(documentKinds, kind)) throw new Error('Unknown document type.')
    const issue = documentIssue(file)
    if (issue) throw new Error(issue)
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!documentTypes[file.type].signature.every((byte, i) => bytes[i] === byte)) {
      throw new Error(documentKinds[kind] + ' does not match its file type. Choose a different file.')
    }
    let binary = ''
    for (let i = 0; i < bytes.length; i += 32768) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 32768))
    }
    return { kind, media_type: file.type, data: btoa(binary) }
  }))
}
