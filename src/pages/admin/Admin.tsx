import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import {
  AlertTriangle,
  BadgeCheck,
  Bug,
  CreditCard,
  Flag,
  Gauge,
  LifeBuoy,
  MessageSquareText,
  Rocket,
  TrendingUp,
  Users,
} from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { useEstAdmin, useIndicateurs } from '@/partage/hooks/useAdmin'
import { useProfil } from '@/partage/hooks/useProfil'
import { useEtatDoubleAuth } from '@/partage/hooks/useDoubleAuth'
import { messageErreur } from '@/partage/lib/erreurs'
import { DoubleAuthAdmin } from '@/components/admin/DoubleAuthAdmin'
import { DashboardSidebar, type SectionNav } from '@/components/dashboard/DashboardSidebar'
import { ChargementPage } from '@/components/ChargementPage'
import { TransitionPage } from '@/components/animation/TransitionPage'

// Back-office (docs/MODULES/admin.md). L'accès est réservé aux admins par la
// base (chaque lecture et action contrôle est_admin_keyli) : ce garde-fou
// d'écran évite seulement d'afficher des pages vides aux autres comptes.
// Thème sombre néon de la console (.theme-console, choix du porteur du
// 2026-12-11) : appliqué ici pour couvrir aussi le /admin du site public.
export default function Admin() {
  const profil = useProfil()
  const estAdmin = useEstAdmin()
  const doubleAuth = useEtatDoubleAuth(estAdmin)

  const cadre = (contenu: ReactNode) => (
    <div className="theme-console console-fond min-h-[calc(100vh-3.5rem)]">{contenu}</div>
  )

  if (profil.isPending) return cadre(<ChargementPage />)
  if (!estAdmin) {
    return cadre(
      <section className="container py-12">
        <Alert variant="erreur">Cet espace est réservé à l'équipe Keyli.</Alert>
      </section>,
    )
  }
  // Second facteur obligatoire : sans session aal2, la base refuse toute
  // donnée d'administration (est_admin_keyli)
  if (doubleAuth.isPending) return cadre(<ChargementPage />)
  if (doubleAuth.isError) {
    return cadre(
      <section className="container py-12">
        <Alert variant="erreur">{messageErreur(doubleAuth.error)}</Alert>
      </section>,
    )
  }
  if (doubleAuth.data.etape !== 'verifiee') return cadre(<DoubleAuthAdmin etat={doubleAuth.data} />)

  return cadre(<Console />)
}

const TITRES: Record<string, string> = {
  '/admin': 'Centre de contrôle',
  '/admin/verifications': 'Vérifications',
  '/admin/signalements': 'Signalements',
  '/admin/retours': 'Retours des utilisateurs',
  '/admin/support': 'Support',
  '/admin/pilote': 'Pilote',
  '/admin/conversion': 'Conversion',
  '/admin/paiements': 'Paiements',
  '/admin/erreurs': 'Erreurs techniques',
  '/admin/equipe': 'Équipe',
}

// Console une fois la double authentification validée : les compteurs de la
// navigation ne sont demandés qu'à ce moment (sinon refus de la base)
function Console() {
  const { pathname } = useLocation()
  const i = useIndicateurs().data
  const superAdmin = useProfil().data?.role_keyli === 'super_admin'
  const titre = TITRES[pathname.replace(/\/$/, '')] ?? 'Administration'

  const sections: SectionNav[] = [
    {
      titre: 'Pilotage',
      entrees: [
        { vers: '/admin', libelle: 'Centre de contrôle', icone: Gauge, fin: true },
        { vers: '/admin/pilote', libelle: 'Pilote', icone: Rocket },
        { vers: '/admin/conversion', libelle: 'Conversion', icone: TrendingUp },
        { vers: '/admin/paiements', libelle: 'Paiements', icone: CreditCard },
      ],
    },
    {
      titre: 'Confiance',
      entrees: [
        {
          vers: '/admin/verifications',
          libelle: 'Vérifications',
          icone: BadgeCheck,
          badge: Number(i?.documents_en_attente ?? 0),
        },
        {
          vers: '/admin/signalements',
          libelle: 'Signalements',
          icone: Flag,
          badge: Number(i?.signalements_en_attente ?? 0),
        },
      ],
    },
    {
      titre: 'Utilisateurs',
      entrees: [
        { vers: '/admin/retours', libelle: 'Retours', icone: MessageSquareText },
        { vers: '/admin/support', libelle: 'Support', icone: LifeBuoy },
      ],
    },
    // Fiches du personnel : réservées au super_admin (contrôlé par la base)
    ...(superAdmin
      ? [{ titre: 'Organisation', entrees: [{ vers: '/admin/equipe', libelle: 'Équipe', icone: Users }] }]
      : []),
    {
      titre: 'Technique',
      entrees: [{ vers: '/admin/erreurs', libelle: 'Erreurs', icone: Bug }],
    },
  ]
  const enAttente = Number(i?.documents_en_attente ?? 0) + Number(i?.signalements_en_attente ?? 0)

  return (
    <div className="flex">
      <div className="hidden lg:sticky lg:top-14 lg:block lg:h-[calc(100vh-3.5rem)] lg:self-start lg:overflow-y-auto [&>aside]:h-full">
        <DashboardSidebar sections={sections} affichage="colonne" logoBlanc accueil="/admin" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="relative overflow-hidden border-b">
          {/* Ligne de balayage lumineuse (décorative) */}
          <span
            aria-hidden
            className="kf-balayage pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-turquoise/60 to-transparent"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-8">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Keyli · Administration
              </p>
              <h1 className="console-texte-neon text-2xl font-bold tracking-tight md:text-3xl">{titre}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {enAttente > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-pending/40 bg-pending/10 px-3 py-1 text-xs font-semibold text-pending-texte">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                  {enAttente} à traiter
                </span>
              )}
              <VoyantEtat />
              <Horloge />
            </div>
          </div>
        </div>
        <DashboardSidebar sections={sections} affichage="barre" />
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <Suspense fallback={<ChargementPage />}>
            <TransitionPage>
              <Outlet />
            </TransitionPage>
          </Suspense>
        </main>
      </div>
    </div>
  )
}

// Voyant « en ligne » : vert tant que le navigateur a du réseau
function VoyantEtat() {
  const [enLigne, setEnLigne] = useState(() => navigator.onLine)
  useEffect(() => {
    const maj = () => setEnLigne(navigator.onLine)
    window.addEventListener('online', maj)
    window.addEventListener('offline', maj)
    return () => {
      window.removeEventListener('online', maj)
      window.removeEventListener('offline', maj)
    }
  }, [])
  return (
    <span className="inline-flex items-center gap-2 rounded-pill border bg-card/60 px-3 py-1 text-xs font-medium">
      <span className="relative flex h-2 w-2" aria-hidden>
        {enLigne && <span className="kf-pulsation absolute inset-0 rounded-pill bg-success" />}
        <span className={`relative h-2 w-2 rounded-pill ${enLigne ? 'bg-success' : 'bg-destructive'}`} />
      </span>
      {enLigne ? 'En ligne' : 'Hors ligne'}
    </span>
  )
}

// Heure d'Abidjan (UTC+0), mise à jour chaque minute
function Horloge() {
  const lire = () =>
    new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Abidjan' })
  const [heure, setHeure] = useState(lire)
  useEffect(() => {
    const t = window.setInterval(() => setHeure(lire()), 30_000)
    return () => window.clearInterval(t)
  }, [])
  return (
    <span className="rounded-pill border bg-card/60 px-3 py-1 font-mono text-xs tabular-nums text-muted-foreground">
      Abidjan {heure}
    </span>
  )
}
