import {validateBackendConfig} from '../src/backend-config.js'
try{
 const config=validateBackendConfig(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_PUBLISHABLE_KEY,{required:true})
 if(config.url!=='https://wxzftqbwjiwzeltgrkfk.supabase.co')throw new Error('Release builds must use the dedicated eClean Supabase project.')
 console.log('Release configuration verified: dedicated project and public key.')
}catch(error){console.error(error.message);process.exitCode=1}
