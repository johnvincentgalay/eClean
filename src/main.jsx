import React from 'react'
import { createRoot } from 'react-dom/client'
import { recovery } from './supabase.js'
import App from './App.jsx'
import './styles.css'

const ResetPassword = React.lazy(() => import('./PasswordRecovery.jsx'))
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {recovery
      ? <React.Suspense fallback={<p role="status">Checking link…</p>}><ResetPassword /></React.Suspense>
      : <App />}
  </React.StrictMode>
)
