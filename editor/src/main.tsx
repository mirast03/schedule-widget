import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'

// Offline copy of the editor. When a newer version is published, the page reloads into it at once:
// a widget's link (?code=...) must reach a version that understands it. The address is kept, so the
// reloaded page still gets the code.
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
