import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/newsreader/400.css'
import '@fontsource/newsreader/400-italic.css'
import './styles/global.css'
import { App } from './app/App'
import { SessionProvider } from './app/SessionProvider'
import { ToastProvider } from './components/ui/Toast'
import { auth } from './store'
import { loadManifest } from './lib/manifest'

// Start the image list now rather than after the sign-in check. Errors are shown where it is used.
void loadManifest().catch(() => undefined)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* "user": follow the system's reduce-motion setting (movement off, fades kept). */}
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <SessionProvider auth={auth}>
          <ToastProvider>
            <App />
          </ToastProvider>
        </SessionProvider>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
)
