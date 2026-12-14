import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import * as Sentry from '@sentry/react'
import App from './App.jsx'
import { PublicDocument } from './public/PublicDocument.jsx'
import { sanitizeSentryEvent } from './utils/sentryPrivacy.js'
import './index.css'
import './styles/status.css'

// Page publique d'un document (client sans compte) : montée avant toute
// machinerie d'auth de l'app connectée, sur son propre chemin /p/:token.
const isPublicDocument = window.location.pathname.startsWith('/p/')

if (isPublicDocument) {
  // Document privé tokenisé : ne pas indexer.
  const meta = document.createElement('meta')
  meta.name = 'robots'
  meta.content = 'noindex, nofollow'
  document.head.appendChild(meta)
}

// Sentry uniquement quand le DSN est fourni au build : no-op en dev local.
if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    release: import.meta.env.VITE_APP_VERSION || undefined,
    sendDefaultPii: false,
    beforeSend: sanitizeSentryEvent,
    tracesSampleRate: 0,
  })
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isPublicDocument ? (
      <PublicDocument />
    ) : (
      <BrowserRouter>
        <App />
      </BrowserRouter>
    )}
  </React.StrictMode>,
)
