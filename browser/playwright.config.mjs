import {defineConfig} from '@playwright/test'
export default defineConfig({
 testDir:'.',
 testMatch:'**/*.spec.mjs',
 timeout:30000,
 retries:0,
 workers:1,
 reporter:[['list'],['html',{open:'never',outputFolder:'../playwright-report'}]],
 use:{baseURL:'http://127.0.0.1:4173',headless:true,trace:'retain-on-failure',screenshot:'only-on-failure'},
 webServer:{command:'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',url:'http://127.0.0.1:4173',timeout:30000,reuseExistingServer:false}
})
