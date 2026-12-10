import test from 'node:test'
import assert from 'node:assert/strict'
import {validateBackendConfig} from '../src/backend-config.js'
test('demo mode requires both settings to be absent',()=>{
 assert.equal(validateBackendConfig('',''),null)
 assert.throws(()=>validateBackendConfig('https://example.supabase.co',''))
 assert.throws(()=>validateBackendConfig('','',{required:true}))
})
test('accepts only browser-safe publishable configuration',()=>{
 assert.deepEqual(validateBackendConfig('https://example.supabase.co/','sb_publishable_example'),{url:'https://example.supabase.co',key:'sb_publishable_example'})
 for(const key of ['sb_secret_example','eyJhbGciOiJIUzI1NiJ9.abc.def','other'])assert.throws(()=>validateBackendConfig('https://example.supabase.co',key))
 for(const url of ['http://example.supabase.co','https://user:password@example.supabase.co','https://example.supabase.co/rest/v1','https://example.supabase.co/?secret=foo'])assert.throws(()=>validateBackendConfig(url,'sb_publishable_example'))
})
