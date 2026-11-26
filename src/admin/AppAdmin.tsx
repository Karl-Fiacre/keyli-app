import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { FournisseurSession } from '@/partage/hooks/useSession'
import { creerClientRequetes } from '@/lib/clientRequetes'
import { CadreAdmin } from '@/admin/CadreAdmin'
import { Redirection } from '@/admin/Redirection'
import { URL_SITE_PUBLIC } from '@/admin/adresses'

// Console d'administration séparée (console-admin.html, build `--mode admin`,
// docs/MODULES/admin.md « Console séparée »). Même code et mêmes pages que
// le /admin du site public, mais servie à part : session distincte, aucun
// outil de suivi, en-têtes de sécurité stricts, protégeable par Cloudflare
// Access. Toute autre adresse renvoie vers le site public.
const EspaceAdmin = lazy(() => import('@/admin/EspaceAdmin'))
const ConnexionAdmin = lazy(() => import('@/admin/ConnexionAdmin'))

const clientRequetes = creerClientRequetes()

export default function AppAdmin() {
  return (
    <QueryClientProvider client={clientRequetes}>
      <FournisseurSession>
        <MotionConfig reducedMotion="user">
          <BrowserRouter>
            <Routes>
              <Route element={<CadreAdmin />}>
                <Route index element={<Navigate to="/admin" replace />} />
                <Route path="connexion" element={<ConnexionAdmin />} />
                <Route path="admin/*" element={<EspaceAdmin />} />
                {/* Fiches d'annonce, pages publiques… : sur le site public */}
                <Route path="*" element={<Redirection vers={URL_SITE_PUBLIC} />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </MotionConfig>
      </FournisseurSession>
    </QueryClientProvider>
  )
}
