// Neutralize spreadsheet formulas in text fields and quote CSV cells.
export function csvCell(value) {
 const raw=String(value??'')
 const safe=/^[\s\u0000-\u001f]*[=+\-@]/.test(raw)||/^[\t\r\n]/.test(raw)?"'"+raw:raw
 return '"'+safe.replaceAll('"','""')+'"'
}
export function attendanceCsv(rows, attendance) {
 return [['Volunteer','Registration','Attendance','Service minutes'],...rows.map(r=>{
  const a=attendance.find(x=>x.registration_id===r.id)
  return [r.volunteer_name,r.status,a?.status??'Not recorded',a?.service_minutes??'']
 })].map(row=>row.map(csvCell).join(',')).join('\r\n')
}
export function safePhotoUrl(value) {
 if(!value)return null
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}
}
export function serviceTime(minutes) {return minutes==null?'Service time not recorded':Math.floor(minutes/60)+'h '+(minutes%60)+'m'}
