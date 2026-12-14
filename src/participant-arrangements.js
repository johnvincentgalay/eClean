export const participantFields=[
 ['eligibility','Volunteer eligibility and guardian arrangements',3,220,'Example: Adults only, or minors with a guardian and prior consent.'],
 ['contact','Public organizer contact point',3,180,'Example: Organization public page or event help desk. Do not enter private personal contact details.'],
 ['access','Accessibility and offline registration route',3,220,'Example: Contact the organizer at the public help desk to register offline. The organizer confirms availability.'],
 ['first_aid','First aid and supervision arrangements',3,220,'Example: Designated first aider at the meeting point.']
]
export function participantInstructions(form, instructions){
 const base=String(instructions??'').trim()
 if(base.length<3||base.length>450)throw new Error('Enter participant instructions (3–450 characters).')
 const lines=participantFields.map(([name,label,min,max])=>{
  const value=String(form.get(name)??'').trim()
  if(value.length<min||value.length>max)throw new Error('Complete '+label.toLowerCase()+'.')
  return label+': '+value
 })
 const result=[base,...lines].join('\n\n')
 if(result.length>1500)throw new Error('Shorten the participant arrangements.')
 return result
}

// Older activities may contain free-form instructions. Only split a complete,
// ordered record so unrecognized formats remain visible in their entirety.
export function parseParticipantInstructions(text) {
  const instructions = String(text ?? '')
  let remainder = instructions
  const details = {}
  for (const [key, label] of [...participantFields].reverse()) {
    const marker = '\n\n' + label + ': '
    const index = remainder.lastIndexOf(marker)
    if (index < 0 || remainder.indexOf(marker) !== index) return { instructions }
    details[key] = remainder.slice(index + marker.length)
    remainder = remainder.slice(0, index)
  }
  return { instructions: remainder, ...details }
}
