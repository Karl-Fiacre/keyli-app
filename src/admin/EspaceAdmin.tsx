import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import { RouteProtegee } from '@/components/RouteProtegee'
import Admin from '@/pages/admin/Admin'

// Pages du back-office (docs/MODULES/admin.md), communes au site public
// (/admin tant que la console n'a pas d'adresse) et à la console séparée.
// Monté sur « admin/* » : les chemins ci-dessous sont relatifs à /admin.
const AdminIndicateurs = lazy(() => import('@/pages/admin/AdminIndicateurs'))
const AdminVerifications = lazy(() => import('@/pages/admin/AdminVerifications'))
const AdminSignalements = lazy(() => import('@/pages/admin/AdminSignalements'))
const AdminRetours = lazy(() => import('@/pages/admin/AdminRetours'))
const AdminSupport = lazy(() => import('@/pages/admin/AdminSupport'))
const AdminPilote = lazy(() => import('@/pages/admin/AdminPilote'))
const AdminConversion = lazy(() => import('@/pages/admin/AdminConversion'))
const AdminPaiements = lazy(() => import('@/pages/admin/AdminPaiements'))
const AdminEquipe = lazy(() => import('@/pages/admin/AdminEquipe'))
const AdminJournal = lazy(() => import('@/pages/admin/AdminJournal'))
const AdminErreurs = lazy(() => import('@/pages/admin/AdminErreurs'))

export default function EspaceAdmin() {
  return (
    <RouteProtegee>
      <Routes>
        <Route element={<Admin />}>
          <Route index element={<AdminIndicateurs />} />
          <Route path="verifications" element={<AdminVerifications />} />
          <Route path="signalements" element={<AdminSignalements />} />
          <Route path="retours" element={<AdminRetours />} />
          <Route path="support" element={<AdminSupport />} />
          <Route path="pilote" element={<AdminPilote />} />
          <Route path="conversion" element={<AdminConversion />} />
          <Route path="paiements" element={<AdminPaiements />} />
          <Route path="equipe" element={<AdminEquipe />} />
          <Route path="journal" element={<AdminJournal />} />
          <Route path="erreurs" element={<AdminErreurs />} />
        </Route>
      </Routes>
    </RouteProtegee>
  )
}
