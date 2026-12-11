import { Suspense } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { ChargementPage } from '@/components/ChargementPage'
import { useSession } from '@/partage/hooks/useSession'
import { useDeconnexion } from '@/partage/hooks/useCompte'
import { URL_SITE_PUBLIC } from '@/admin/adresses'
import { cn } from '@/lib/utils'

// Cadre de la console d'administration séparée : en-tête sobre (logo,
// compte connecté, déconnexion), sans menu public, bandeau cookies ni
// outils de suivi publicitaire. Thème sombre néon (.theme-console) ; dans
// l'espace /admin, le logo est porté par la barre latérale sur grand écran.
export function CadreAdmin() {
  const { session } = useSession()
  const dansEspace = useLocation().pathname.startsWith('/admin')
  const deconnexion = useDeconnexion()
  const naviguer = useNavigate()

  const seDeconnecter = () => {
    deconnexion.mutate(undefined, { onSettled: () => naviguer('/connexion', { replace: true }) })
  }

  return (
    <div className="theme-console console-fond flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between gap-3 px-4 md:px-8">
          <Link to="/admin" className="flex shrink-0 items-center gap-3" aria-label="Console d'administration Keyli">
            <img
              src="/keyli-logo-blanc-120.png"
              srcSet="/keyli-logo-blanc-120.png 1x, /keyli-logo-blanc-240.png 2x"
              alt="Keyli"
              className={cn('h-8 w-auto', dansEspace && 'lg:hidden')}
            />
            <span className="rounded-pill border border-turquoise/40 bg-turquoise/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-turquoise">
              Console
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <a
              href={URL_SITE_PUBLIC}
              target="_blank"
              rel="noreferrer"
              className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline"
            >
              Voir le site
            </a>
            {session && (
              <>
                <span className="hidden max-w-[16rem] truncate text-sm text-muted-foreground md:inline">
                  {session.user.email}
                </span>
                <Button variant="outline" size="sm" onClick={seDeconnecter} disabled={deconnexion.isPending}>
                  Se déconnecter
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="contenu" className="flex-1">
        <Suspense fallback={<ChargementPage />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
