import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import '../styles/dashboard-animations.css'
import AppAdmin from './AppAdmin'
import { installerJournalGlobal } from '@/lib/journal'

// Point d'entrée de la console d'administration (console-admin.html)
installerJournalGlobal()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppAdmin />
  </StrictMode>,
)
