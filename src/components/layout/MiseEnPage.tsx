import { Suspense, useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { motion, useScroll, useSpring } from 'motion/react'
import { Button } from '@/components/ui/button'
import { useSession } from '@/partage/hooks/useSession'
import { useDeconnexion } from '@/partage/hooks/useCompte'
import { useProfil } from '@/partage/hooks/useProfil'
import { useMessagesNonLus, useMessagesTempsReel } from '@/partage/hooks/useMessagerie'
import { ClocheNotifications } from '@/components/layout/ClocheNotifications'
import { LienEvitement } from '@/components/layout/LienEvitement'
import { TransitionPage } from '@/components/animation/TransitionPage'
import { PorteCgu } from '@/components/juridique/PorteCgu'
import { ChargementPage } from '@/components/ChargementPage'
import { retirerChoix, suiviConfigure } from '@/lib/suivi'
import { Apparition } from '@/components/animation/Apparition'
import { DeclencheurGuide } from '@/components/guide/DeclencheurGuide'
import { ouvrirGuide } from '@/lib/guideVisite'

// Mise en page commune : en-tête avec le logotype officiel
// (public/keyli-logo-*.png, déclinés par docs/keyli_brand_assets/generer-raster.cjs
// depuis le fichier source — jamais redessiné dans un composant, docs/LOGO.md). Sur petit écran, les liens
// passent dans un menu repliable.
export function MiseEnPage() {
  const { session } = useSession()
  const deconnexion = useDeconnexion()
  const naviguer = useNavigate()
  const { pathname } = useLocation()
  const role = useProfil().data?.role_keyli
  const publie = role === 'owner' || role === 'agency'
  const [menuOuvert, setMenuOuvert] = useState(false)
  // Messagerie : nouveaux messages en temps réel, pastille des non-lus
  useMessagesTempsReel()
  const nonLus = useMessagesNonLus().data ?? 0
  // Trait de progression du défilement sous l'en-tête (registre cinématique)
  const { scrollYProgress } = useScroll()
  const progression = useSpring(scrollYProgress, { stiffness: 140, damping: 26, restDelta: 0.001 })

  // Le menu mobile se referme à chaque changement de page
  useEffect(() => setMenuOuvert(false), [pathname])

  const liens: Array<{ vers: string; libelle: string; pastille?: number }> = [
    { vers: '/recherche', libelle: 'Rechercher' },
    { vers: '/a-propos', libelle: 'À propos' },
    ...(role && role !== 'admin' && role !== 'super_admin'
      ? [{ vers: '/tableau-de-bord', libelle: 'Tableau de bord' }]
      : []),
    { vers: '/messages', libelle: 'Messages', pastille: nonLus },
    { vers: '/reservations', libelle: 'Réservations' },
    { vers: '/favoris', libelle: 'Favoris' },
    ...(publie
      ? [
          { vers: '/annonces', libelle: 'Mes annonces' },
          { vers: '/abonnement', libelle: 'Abonnement' },
        ]
      : []),
    { vers: '/profil', libelle: 'Mon profil' },
    ...(role === 'admin' || role === 'super_admin' ? [{ vers: '/admin', libelle: 'Admin' }] : []),
  ]
  // Quitter d'abord la page en cours : sinon une page protégée renverrait vers
  // la connexion en mémorisant cette page, et le compte suivant y atterrirait
  const seDeconnecter = () => {
    naviguer('/', { replace: true })
    deconnexion.mutate()
  }

  return (
    <div className="flex min-h-screen flex-col">
      <LienEvitement />
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <motion.div
          aria-hidden
          className="absolute inset-x-0 -bottom-px h-0.5 origin-left bg-gradient-to-r from-turquoise via-primary-glow to-turquoise"
          style={{ scaleX: progression }}
        />
        <div className="container flex h-16 items-center justify-between gap-3">
          <Link to="/" aria-label="Keyli — accueil" className="shrink-0">
            <img
              src="/keyli-logo-120.png"
              srcSet="/keyli-logo-120.png 1x, /keyli-logo-240.png 2x, /keyli-logo-480.png 4x"
              alt="Keyli"
              className="h-12 w-auto"
            />
          </Link>
          <div className="flex items-center gap-1">
            <nav className="hidden items-center gap-1 lg:flex">
              {(session ? liens : liens.slice(0, 2)).map((l) => (
                <Button key={l.vers} variant="ghost" asChild>
                  <Link to={l.vers}>
                    {l.libelle}
                    <Pastille nombre={l.pastille} />
                  </Link>
                </Button>
              ))}
              {session ? (
                <Button variant="outline" onClick={seDeconnecter}>
                  Se déconnecter
                </Button>
              ) : (
                <>
                  <Button variant="ghost" asChild>
                    <Link to="/connexion">Se connecter</Link>
                  </Button>
                  <Button asChild data-guide="compte">
                    <Link to="/inscription">Créer un compte</Link>
                  </Button>
                </>
              )}
            </nav>
            {session && <ClocheNotifications />}
            <Button
              variant="ghost"
              className="lg:hidden"
              aria-label={menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={menuOuvert}
              aria-controls="menu-principal"
              data-guide={session ? undefined : 'compte'}
              onClick={() => setMenuOuvert((o) => !o)}
            >
              {menuOuvert ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
            </Button>
          </div>
        </div>
        {/* Menu mobile : se déplie et se replie en hauteur (lot 2) */}
        <Apparition visible={menuOuvert} variante="volet" className="border-t lg:hidden">
          <nav id="menu-principal" className="container flex flex-col gap-1 py-3">
            {(session ? liens : liens.slice(0, 2)).map((l) => (
              <Button key={l.vers} variant="ghost" asChild className="justify-start">
                <Link to={l.vers}>
                  {l.libelle}
                  <Pastille nombre={l.pastille} />
                </Link>
              </Button>
            ))}
            {session ? (
              <Button variant="outline" onClick={seDeconnecter} className="mt-2">
                Se déconnecter
              </Button>
            ) : (
              <>
                <Button variant="ghost" asChild className="justify-start">
                  <Link to="/connexion">Se connecter</Link>
                </Button>
                <Button asChild className="mt-2">
                  <Link to="/inscription">Créer un compte</Link>
                </Button>
              </>
            )}
          </nav>
        </Apparition>
      </header>
      <main id="contenu" tabIndex={-1} className="flex-1 outline-none">
        <TransitionPage variante="rideau">
          <PorteCgu>
            <Suspense fallback={<ChargementPage />}>
              <Outlet />
            </Suspense>
          </PorteCgu>
        </TransitionPage>
      </main>
      <footer className="border-t py-6 text-center text-xs text-muted-foreground">
        <nav aria-label="Informations légales" className="mb-3 flex flex-wrap justify-center gap-x-5 gap-y-2">
          <Link to="/a-propos" className="hover:text-foreground hover:underline">
            À propos
          </Link>
          <Link to="/partenaires" className="hover:text-foreground hover:underline">
            Devenir partenaire
          </Link>
          <button type="button" onClick={ouvrirGuide} className="hover:text-foreground hover:underline">
            Guide du site
          </button>
          <Link to="/aide" className="hover:text-foreground hover:underline">
            Aide
          </Link>
          <Link to="/conditions" className="hover:text-foreground hover:underline">
            Conditions générales
          </Link>
          <Link to="/confidentialite" className="hover:text-foreground hover:underline">
            Confidentialité
          </Link>
          <Link to="/mentions-legales" className="hover:text-foreground hover:underline">
            Mentions légales
          </Link>
          {suiviConfigure() && (
            <button type="button" onClick={retirerChoix} className="hover:text-foreground hover:underline">
              Cookies publicitaires
            </button>
          )}
        </nav>
        © {new Date().getFullYear()} Keyli — Nguessan-IT, Abidjan
      </footer>
      {/* Bulles numérotées : première visite, ou à la demande */}
      <DeclencheurGuide />
    </div>
  )
}

// Nombre de messages non lus à côté du lien « Messages »
function Pastille({ nombre }: { nombre?: number }) {
  if (!nombre) return null
  return (
    <span className="ml-1.5 rounded-pill bg-primary px-1.5 py-0.5 text-[11px] font-semibold leading-none text-primary-foreground">
      {nombre > 99 ? '99+' : nombre}
      <span className="sr-only">
        {' '}
        message{nombre > 1 ? 's' : ''} non lu{nombre > 1 ? 's' : ''}
      </span>
    </span>
  )
}
