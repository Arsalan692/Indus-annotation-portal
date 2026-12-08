import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/newsreader/400.css'
import '@fontsource/newsreader/400-italic.css'
import './styles/global.css'
import { App } from './app/App'
import { SessionProvider } from './app/SessionProvider'
import { ToastProvider } from './components/ui/Toast'
import { createLocalAuth } from './store/localAuth'

// Phase 5 swaps this for the Supabase store when VITE_SUPABASE_URL is set.
const auth = createLocalAuth()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider auth={auth}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
)
