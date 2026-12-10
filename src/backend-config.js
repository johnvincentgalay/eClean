// VITE_* values are compiled into public browser assets. Never accept a privileged key.
export function validateBackendConfig(urlValue,keyValue,{required=false}={}){
 const url=String(urlValue||'').trim(),key=String(keyValue||'').trim()
 if(!url&&!key&&!required)return null
 if(!url||!key)throw new Error('Both public Supabase settings must be configured.')
 let parsed
 try{parsed=new URL(url)}catch{throw new Error('Invalid Supabase project URL.')}
 if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.search||parsed.hash||parsed.pathname!=='/')throw new Error('Use an HTTPS Supabase project origin.')
 if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))throw new Error('Use a Supabase publishable key, not a secret or legacy JWT.')
 return {url:parsed.origin,key}
}
