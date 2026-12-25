import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'
import { ArrowLeft, ArrowRight, Building2, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSession } from '@/partage/hooks/useSession'
import { DUREE, EASE_CINEMA, RESSORT } from '@/lib/cinema'
import { etapesUtiles, placerBulle, type Cote, type ParcoursGuide } from '@/lib/guideVisite'
import { cn } from '@/lib/utils'

const HALO = 8 // marge de lumière autour de l'élément désigné
const ATTENTE_MAX = 4000 // au-delà, l'élément n'existe pas : étape retirée

// Premier élément visible portant ce repère (un même repère peut exister en
// version ordinateur et en version téléphone)
function trouverCible(cible: string): HTMLElement | null {
  const candidats = document.querySelectorAll<HTMLElement>(`[data-guide="${cible}"]`)
  return [...candidats].find((e) => e.offsetWidth > 0 && e.offsetHeight > 0) ?? null
}

// Défilement qui amène l'élément sous l'en-tête fixe, avec la place pour la
// bulle (null : élément de l'en-tête, toujours visible)
function defilementVers(element: HTMLElement): number | null {
  if (element.closest('header')) return null
  const r = element.getBoundingClientRect()
  const marge = innerWidth < 768 ? 84 : Math.max(96, (innerHeight - r.height - 220) / 2)
  const bas = document.documentElement.scrollHeight - innerHeight
  return Math.round(Math.min(bas, Math.max(0, r.top + scrollY - marge)))
}

// Guide de visite (docs/MODULES/guide-visite.md) : un mot d'accueil qui
// demande le but du visiteur, puis des bulles numérotées qui glissent d'un
// élément à l'autre. Chargé à la demande par DeclencheurGuide.
export default function GuideVisite({ onFermer }: { onFermer: () => void }) {
  const [parcours, setParcours] = useState<ParcoursGuide | null>(null)
  const naviguer = useNavigate()
  const { pathname } = useLocation()

  const choisir = (p: ParcoursGuide) => {
    if (pathname !== '/') naviguer('/')
    setParcours(p)
  }

  return (
    <AnimatePresence mode="wait">
      {parcours ? (
        <Visite key="visite" parcours={parcours} onFermer={onFermer} />
      ) : (
        <MotAccueil key="accueil" onChoisir={choisir} onFermer={onFermer} />
      )}
    </AnimatePresence>
  )
}

// Carte posée en bas de l'écran : elle ne bloque pas la page
function MotAccueil({
  onChoisir,
  onFermer,
}: {
  onChoisir: (p: ParcoursGuide) => void
  onFermer: () => void
}) {
  const choix = [
    { parcours: 'chercheur', icone: Search, titre: 'Je cherche', texte: 'Louer, acheter ou séjourner' },
    { parcours: 'annonceur', icone: Building2, titre: 'Je propose un bien', texte: 'Propriétaire, agence ou hôtel' },
  ] as const
  return (
    <motion.section
      role="dialog"
      aria-labelledby="guide-accueil"
      onKeyDown={(e) => e.key === 'Escape' && onFermer()}
      initial={{ opacity: 0, y: 40, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, transition: { duration: 0.18 } }}
      transition={{ duration: DUREE.base, ease: EASE_CINEMA }}
      className="fixed inset-x-3 bottom-3 z-[55] rounded-accueil border bg-card p-5 text-card-foreground shadow-lift sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[25rem]"
    >
      <div className="flex items-start gap-3">
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center" aria-hidden>
          <span className="kf-guide-onde absolute inset-0 rounded-full bg-turquoise" />
          <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-turquoise text-lg font-bold text-primary">
            1
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="guide-accueil" className="font-titre text-xl font-bold">
            Bienvenue sur Keyli
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Suivez les bulles numérotées : une minute suffit. Que voulez-vous faire ?
          </p>
        </div>
        <Button variant="ghost" className="h-9 w-9 px-0 -mr-2 -mt-2 shrink-0" aria-label="Fermer le guide" onClick={onFermer}>
          <X className="h-5 w-5" aria-hidden />
        </Button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {choix.map(({ parcours, icone: Icone, titre, texte }, i) => (
          <motion.button
            key={parcours}
            type="button"
            onClick={() => onChoisir(parcours)}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUREE.rapide, ease: EASE_CINEMA, delay: 0.25 + i * 0.08 }}
            className="rounded-lg border p-3 text-left transition-colors hover:border-turquoise hover:bg-turquoise/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icone className="h-5 w-5 text-turquoise" aria-hidden />
            <span className="mt-2 block font-semibold">{titre}</span>
            <span className="block text-xs text-muted-foreground">{texte}</span>
          </motion.button>
        ))}
      </div>
      <button
        type="button"
        onClick={onFermer}
        className="mt-3 w-full rounded-md py-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Je visite sans guide
      </button>
    </motion.section>
  )
}

const RESSORT_LUMIERE = { stiffness: 210, damping: 30, mass: 0.9 }

function Visite({ parcours, onFermer }: { parcours: ParcoursGuide; onFermer: () => void }) {
  const { session } = useSession()
  const naviguer = useNavigate()
  const { pathname } = useLocation()
  const reduit = useReducedMotion() ?? false

  const [absentes, setAbsentes] = useState<ReadonlySet<string>>(new Set())
  const [rang, setRang] = useState(0)
  // Page où un premier élément a été trouvé : la lumière ne s'allume qu'alors
  const [pagePrete, setPagePrete] = useState<string | null>(null)
  const [cote, setCote] = useState<Cote>('dessous')

  const etapes = etapesUtiles(parcours, !!session, absentes)
  const numero = Math.min(rang, etapes.length - 1)
  const etape = etapes[numero]
  const derniere = numero === etapes.length - 1

  const bulle = useRef<HTMLDivElement>(null)
  // Page de la dernière bulle posée : on ne glisse pas d'une page à l'autre
  const pagePosee = useRef<string | null>(null)

  // Lumière et bulle : valeurs animées par un ressort, sans nouveau rendu
  const x = useSpring(0, RESSORT_LUMIERE)
  const y = useSpring(0, RESSORT_LUMIERE)
  const l = useSpring(0, RESSORT_LUMIERE)
  const h = useSpring(0, RESSORT_LUMIERE)
  const bx = useSpring(0, RESSORT_LUMIERE)
  const by = useSpring(0, RESSORT_LUMIERE)
  const fleche = useMotionValue(40)
  // Bulbe à cheval sur le coin, pour ne rien cacher, mais jamais hors écran
  const bulbeX = useTransform(x, (v) => Math.max(-20, 4 - v))
  const bulbeY = useTransform(y, (v) => Math.max(-20, 4 - v))

  // Conduit à la page de l'étape. Si le visiteur change lui-même de page
  // (retour du navigateur), le guide s'efface.
  const arrivee = useRef<string | null>(null)
  useEffect(() => {
    if (pathname === etape.page) arrivee.current = etape.id
    else if (arrivee.current === etape.id) onFermer()
    else naviguer(etape.page)
  }, [pathname, etape.id, etape.page, naviguer, onFermer])

  // Cherche l'élément, l'amène à l'écran, puis le suit à chaque image
  // (défilement, chargement des photos, rotation du téléphone)
  useEffect(() => {
    if (pathname !== etape.page) return
    let image = 0
    let element: HTMLElement | null = null
    const debut = performance.now()
    // La page bouge encore pendant le trajet (photos, effets de profondeur) :
    // une fois le défilement arrêté, on corrige la position, quelques fois au
    // plus, et jamais si le visiteur fait défiler lui-même
    let essais = 0
    let dernierY = -1
    let immobile = 0
    let main = false
    const reprendreLaMain = () => {
      main = true
    }
    window.addEventListener('wheel', reprendreLaMain, { passive: true })
    window.addEventListener('touchmove', reprendreLaMain, { passive: true })
    const ajuster = (e: HTMLElement) => {
      immobile = scrollY === dernierY ? immobile + 1 : 0
      dernierY = scrollY
      if (main || essais >= 5 || (essais > 0 && immobile < 8)) return
      const but = defilementVers(e)
      if (but === null || Math.abs(but - scrollY) < 24) return
      essais += 1
      immobile = 0
      scrollTo({ top: but, behavior: reduit ? 'instant' : 'smooth' })
    }

    const suivre = () => {
      image = requestAnimationFrame(suivre)
      if (!element?.isConnected) {
        element = trouverCible(etape.cible)
        if (!element) {
          if (performance.now() - debut > ATTENTE_MAX) {
            cancelAnimationFrame(image)
            if (etapes.length === 1) onFermer()
            else setAbsentes((a) => new Set(a).add(etape.id))
          }
          return
        }
        setPagePrete(etape.page)
      }
      ajuster(element)
      // Largeur sans la barre de défilement
      const largeur = document.documentElement.clientWidth
      const r = element.getBoundingClientRect()
      const haut = Math.max(r.top - HALO, 4)
      const bas = Math.min(r.bottom + HALO, innerHeight - 4)
      const gauche = Math.max(r.left - HALO, 4)
      const droite = Math.min(r.right + HALO, largeur - 4)
      const cible = { x: gauche, y: haut, l: Math.max(0, droite - gauche), h: Math.max(0, bas - haut) }
      const b = bulle.current
      if (!b) return
      const place = placerBulle(cible, { l: b.offsetWidth, h: b.offsetHeight }, { l: largeur, h: innerHeight })
      setCote(place.cote)
      fleche.set(place.fleche)
      const valeurs = [
        [x, cible.x],
        [y, cible.y],
        [l, cible.l],
        [h, cible.h],
        [bx, place.x],
        [by, place.y],
      ] as const
      // Première bulle de la page, ou mouvements réduits : posée directement à sa place
      const direct = reduit || pagePosee.current !== etape.page
      for (const [valeur, v] of valeurs) {
        if (direct) valeur.jump(v)
        else valeur.set(v)
      }
      pagePosee.current = etape.page
    }
    image = requestAnimationFrame(suivre)
    return () => {
      cancelAnimationFrame(image)
      window.removeEventListener('wheel', reprendreLaMain)
      window.removeEventListener('touchmove', reprendreLaMain)
    }
    // Les valeurs animées sont stables ; le nombre d'étapes ne relance pas la recherche
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, etape.id, reduit])

  const visible = pagePrete === etape.page && pathname === etape.page

  // Le lecteur d'écran lit chaque bulle ; à la fermeture, le focus revient
  // où il était
  const origine = useRef<Element | null>(null)
  useLayoutEffect(() => {
    origine.current = document.activeElement
    return () => {
      if (origine.current instanceof HTMLElement && origine.current.isConnected)
        origine.current.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    if (visible) bulle.current?.focus({ preventScroll: true })
  }, [visible, etape.id])

  const suivant = useCallback(() => (derniere ? onFermer() : setRang(numero + 1)), [derniere, numero, onFermer])
  const precedent = () => setRang(Math.max(0, numero - 1))

  const clavier = (e: KeyboardEvent) => {
    if (e.key === 'Escape') onFermer()
    else if (e.key === 'ArrowRight') suivant()
    else if (e.key === 'ArrowLeft') precedent()
    else if (e.key === 'Tab') {
      // Le focus reste dans la bulle tant que le guide est ouvert
      const boutons = [...(bulle.current?.querySelectorAll<HTMLElement>('button') ?? [])]
      const premier = boutons[0]
      const dernier = boutons.at(-1)
      const actif = document.activeElement
      if (e.shiftKey && (actif === premier || actif === bulle.current)) {
        e.preventDefault()
        dernier?.focus()
      } else if (!e.shiftKey && actif === dernier) {
        e.preventDefault()
        premier?.focus()
      }
    }
  }

  return (
    <motion.div
      className="fixed inset-0 z-[55]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      transition={{ duration: DUREE.rapide }}
      onKeyDown={clavier}
    >
      {/* Lumière : tout s'assombrit sauf l'élément désigné */}
      <motion.div
        aria-hidden
        className="kf-guide-lumiere absolute rounded-accueil"
        animate={{ opacity: visible ? 1 : 0 }}
        style={{ x, y, width: l, height: h }}
      >
        <span className="kf-guide-contour absolute inset-0 rounded-accueil border-2 border-turquoise" />
        {/* Bulbe numéroté, posé sur le coin de l'élément */}
        <motion.span
          className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center"
          style={{ x: bulbeX, y: bulbeY }}
        >
          <span className="kf-guide-onde absolute inset-0 rounded-full bg-turquoise" />
          <span className="kf-guide-onde absolute inset-0 rounded-full bg-turquoise [animation-delay:0.8s]" />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={etape.id}
              className="relative flex h-10 w-10 items-center justify-center rounded-full border-2 border-background bg-turquoise text-base font-bold text-primary shadow-lift"
              initial={{ scale: 0, rotate: -120 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 17 }}
            >
              {numero + 1}
            </motion.span>
          </AnimatePresence>
        </motion.span>
      </motion.div>
      {!visible && <div className="absolute inset-0 bg-primary/60" aria-hidden />}

      <motion.div
        ref={bulle}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-titre"
        aria-describedby="guide-texte"
        tabIndex={-1}
        style={{ x: bx, y: by }}
        animate={{ opacity: visible ? 1 : 0, scale: visible ? 1 : 0.96 }}
        transition={RESSORT}
        className={cn(
          'absolute left-0 top-0 w-[min(22rem,calc(100vw-1.5rem))] rounded-accueil bg-card p-5 text-card-foreground shadow-lift outline-none',
          !visible && 'pointer-events-none',
        )}
      >
        {cote !== 'pose' && (
          <motion.span
            aria-hidden
            className={cn(
              'absolute -ml-2 -mt-2 h-4 w-4 rotate-45 rounded-[3px] bg-card',
              cote === 'dessous' && 'top-0',
              cote === 'dessus' && 'top-full',
              cote === 'droite' && 'left-0',
              cote === 'gauche' && 'left-full',
            )}
            style={cote === 'dessous' || cote === 'dessus' ? { left: fleche } : { top: fleche }}
          />
        )}
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Étape {numero + 1} sur {etapes.length}
          </p>
          <Button variant="ghost" className="h-9 w-9 px-0 -my-2 -mr-2" aria-label="Quitter le guide" onClick={onFermer}>
            <X className="h-5 w-5" aria-hidden />
          </Button>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={etape.id}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14, transition: { duration: 0.12 } }}
            transition={{ duration: DUREE.rapide, ease: EASE_CINEMA }}
          >
            <h2 id="guide-titre" className="mt-1 font-titre text-xl font-bold leading-snug">
              {etape.titre}
            </h2>
            <p id="guide-texte" className="mt-1.5 text-sm text-muted-foreground">
              {etape.texte}
            </p>
          </motion.div>
        </AnimatePresence>

        {/* Progression : un point par bulle, le point actif s'allonge */}
        <div className="mt-4 flex items-center gap-1.5" aria-hidden>
          {etapes.map((e, i) => (
            <motion.span
              key={e.id}
              className={cn('h-1.5 rounded-full', i <= numero ? 'bg-turquoise' : 'bg-secondary')}
              animate={{ width: i === numero ? 26 : 8 }}
              transition={RESSORT}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" className={cn('-ml-2', numero === 0 && 'invisible')} onClick={precedent}>
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden />
            Retour
          </Button>
          <div className="flex gap-2">
            {derniere && etape.action && (
              <Button variant="outline" size="sm" onClick={onFermer}>
                Terminer
              </Button>
            )}
            {derniere && etape.action ? (
              <Button
                size="sm"
                onClick={() => {
                  onFermer()
                  naviguer(etape.action!.vers)
                }}
              >
                {etape.action.libelle}
              </Button>
            ) : (
              <Button size="sm" onClick={suivant}>
                {derniere ? 'Terminer' : 'Suivant'}
                {!derniere && <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden />}
              </Button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
