import { useEffect, useRef, useState } from 'react'
import { Info, MapPinOff, X } from 'lucide-react'
import { CarteAnnonce, type ResumeAnnonce } from '@/components/annonce/CarteAnnonce'
import { useConfigCarte } from '@/hooks/useConfigCarte'
import { usePositionsAnnonces } from '@/partage/hooks/useRecherche'
import { chargerGoogleMaps } from '@/lib/googleMaps'
import { formatPrixCourt } from '@/partage/lib/format'
import { regrouperPoints, ZOOM_MAX_CARTE } from '@/partage/lib/regroupementCarte'
import { cn } from '@/lib/utils'

const ABIDJAN = { lat: 5.36, lng: -4.0083 }

// Quand Google Maps est en défaut, retirer un repère lève aussi une erreur
function detacher(reperes: google.maps.marker.AdvancedMarkerElement[]) {
  try {
    for (const r of reperes) r.map = null
  } catch {
    // La carte disparaît de toute façon avec ses repères
  }
}

// Vue carte du catalogue : un repère de prix par annonce affichée, à sa
// position APPROXIMATIVE (calculée par la base, décision du porteur du
// 2026-11-04 — l'adresse exacte se donne par la messagerie). Un clic sur
// un repère ouvre l'aperçu de l'annonce. Les repères qui se recouvriraient
// sont réunis en « 17 annonces » : un clic zoome dessus ou, au zoom maximal,
// les liste (demande du porteur, 2026-12-19).
export function CarteCatalogue({ annonces, sejour }: { annonces: ResumeAnnonce[]; sejour?: string }) {
  const config = useConfigCarte()
  const positions = usePositionsAnnonces(
    annonces.map((a) => a.id),
    true,
  )
  const conteneur = useRef<HTMLDivElement>(null)
  // Carte gardée dans l'état : les repères se posent dès qu'elle existe
  const [carte, setCarte] = useState<google.maps.Map | null>(null)
  const reperes = useRef<google.maps.marker.AdvancedMarkerElement[]>([])
  const [indisponible, setIndisponible] = useState(false)
  const [choisies, setChoisies] = useState<string[]>([])
  const [zoom, setZoom] = useState(12)

  // Chargement de la carte (bibliothèque chargée seulement quand la vue est ouverte)
  useEffect(() => {
    const cfg = config.data
    if (!cfg || !conteneur.current || carte) return
    let annule = false
    chargerGoogleMaps(cfg.cle)
      .then(() => Promise.all([google.maps.importLibrary('maps'), google.maps.importLibrary('marker')]))
      .then(([maps]) => {
        if (annule || !conteneur.current) return
        const { Map } = maps as google.maps.MapsLibrary
        const c = new Map(conteneur.current, {
          center: ABIDJAN,
          zoom: 12,
          minZoom: 6,
          maxZoom: ZOOM_MAX_CARTE,
          mapId: cfg.mapId,
          disableDefaultUI: true,
          zoomControl: true,
          zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_BOTTOM },
          fullscreenControl: true,
          fullscreenControlOptions: { position: google.maps.ControlPosition.RIGHT_TOP },
          gestureHandling: 'cooperative',
          clickableIcons: false,
        })
        c.addListener('click', () => setChoisies([]))
        c.addListener('idle', () => setZoom(c.getZoom() ?? 12))
        setCarte(c)
      })
      .catch(() => {
        if (!annule) setIndisponible(true)
      })
    return () => {
      annule = true
    }
  }, [config.data, carte])

  // Cadrage sur toutes les annonces, à chaque nouveau résultat de recherche
  useEffect(() => {
    const pos = positions.data
    if (!carte || !pos) return
    const points = annonces.flatMap((a) => pos.get(a.id) ?? [])
    setChoisies([])
    if (points.length > 1) {
      const limites = new google.maps.LatLngBounds()
      for (const p of points) limites.extend(p)
      carte.fitBounds(limites, 48)
    } else if (points.length === 1) {
      carte.setCenter(points[0])
      carte.setZoom(14)
    }
  }, [carte, positions.data, annonces])

  // Repères : recalculés aussi à chaque changement de zoom
  useEffect(() => {
    const c = carte
    const pos = positions.data
    if (!c || !pos) return
    detacher(reperes.current)
    const groupes = regrouperPoints(
      annonces.flatMap((a) => {
        const position = pos.get(a.id)
        return position ? [{ element: a, position }] : []
      }),
      zoom,
    )
    const poserRepere = ({ position, elements }: (typeof groupes)[number]) => {
      const [a] = elements
      const groupe = elements.length > 1
      const libelle = groupe ? `${elements.length} annonces` : formatPrixCourt(a.prix)
      const pastille = document.createElement('button')
      pastille.type = 'button'
      pastille.textContent = libelle
      pastille.setAttribute('aria-label', groupe ? `${libelle} à cet endroit` : `${a.titre}, ${libelle}`)
      pastille.className = cn(
        'rounded-pill border-2 px-2.5 py-1 text-xs font-bold shadow-md transition-transform duration-150 hover:scale-110',
        groupe
          ? 'border-background bg-turquoise text-primary'
          : a.verifiee
            ? 'border-primary-foreground bg-primary text-primary-foreground'
            : 'border-primary bg-card text-primary',
      )
      const repere = new google.maps.marker.AdvancedMarkerElement({
        map: c,
        position,
        content: pastille,
        title: groupe ? libelle : a.titre,
        zIndex: groupe ? 1 : 0,
      })
      repere.addListener('gmp-click', () => {
        if (!groupe || zoom >= ZOOM_MAX_CARTE) {
          setChoisies(elements.map((e) => e.id))
          return
        }
        // Zoom sur le groupe, d'un cran au moins (petit écran)
        setChoisies([])
        const limites = new google.maps.LatLngBounds()
        for (const e of elements) limites.extend(pos.get(e.id) ?? position)
        google.maps.event.addListenerOnce(c, 'idle', () => {
          if ((c.getZoom() ?? 0) <= zoom) c.setZoom(Math.min(zoom + 1, ZOOM_MAX_CARTE))
        })
        c.fitBounds(limites, 16)
      })
      return repere
    }
    // Google refuse les repères si sa clé ou son service est en défaut :
    // sans ce filet, l'erreur effacerait toute la page
    try {
      reperes.current = groupes.map(poserRepere)
    } catch {
      reperes.current = []
      setIndisponible(true)
    }
  }, [carte, positions.data, annonces, zoom])

  // Démontage : détache les repères
  useEffect(
    () => () => {
      detacher(reperes.current)
    },
    [],
  )

  const apercus = annonces.filter((a) => choisies.includes(a.id))

  if ((config.isSuccess && !config.data) || indisponible) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-10 text-center text-muted-foreground">
        <MapPinOff className="h-8 w-8" aria-hidden />
        <p>La carte est indisponible pour le moment. Passez en vue liste.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-lg border bg-secondary">
        <div ref={conteneur} className="h-[60vh] min-h-[360px] w-full" />
        {apercus.length > 0 && (
          <div className="absolute inset-x-3 bottom-3 sm:left-auto sm:w-80">
            <button
              type="button"
              onClick={() => setChoisies([])}
              aria-label="Fermer l’aperçu"
              className="absolute -right-2 -top-2 z-10 rounded-pill border bg-card p-1 shadow-md"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
            {apercus.length === 1 ? (
              <div className="kf-page shadow-lift">
                <CarteAnnonce annonce={apercus[0]} source="map" sejour={sejour} />
              </div>
            ) : (
              <div className="kf-page max-h-80 overflow-y-auto rounded-lg border bg-card p-3 shadow-lift">
                <p className="mb-2 text-sm font-semibold">{apercus.length} annonces à cet endroit</p>
                <ul className="space-y-3">
                  {apercus.map((a) => (
                    <li key={a.id}>
                      <CarteAnnonce annonce={a} source="map" sejour={sejour} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden />
        Positions approximatives (à quelques centaines de mètres près) : l’adresse exacte vous est donnée par
        l’annonceur.
      </p>
    </div>
  )
}
