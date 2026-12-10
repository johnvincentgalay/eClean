export const evidenceBucket='eclean-event-evidence'
export const evidenceLimit=5*1024*1024
export const evidenceTypes=['image/jpeg','image/png','image/webp']
export function photoPath(eventId,slot){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(eventId)||!['before','after'].includes(slot))throw new Error('Invalid photo slot.')
 return eventId+'/'+slot
}
export function validatePhoto(file){
 if(!file||!evidenceTypes.includes(file.type))throw new Error('Choose a JPEG, PNG or WebP image.')
 if(!Number.isFinite(file.size)||file.size<=0||file.size>evidenceLimit)throw new Error('Choose an image between 1 byte and 5 MB.')
 return file
}
