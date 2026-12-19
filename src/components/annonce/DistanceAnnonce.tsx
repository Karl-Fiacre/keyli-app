import { useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { usePositionsAnnonces } from '@/partage/hooks/useRecherche'
import { messageErreur } from '@/partage/lib/erreurs'
import { distanceKm, libelleDistance, type PointGps } from '@/partage/lib/recherche'
import { positionNavigateur } from '@/lib/positionNavigateur'
import { cn } from '@/lib/utils'

// Distance entre le chercheur et le logement, à sa demande. Calculée dans la
// page à partir de la position APPROXIMATIVE de l'annonce (la seule lisible
// par le client) : arrondie au demi-kilomètre et en ligne droite.
export function DistanceAnnonce({ propertyId }: { propertyId: string }) {
  const [moi, setMoi] = useState<PointGps | null>(null)
  const [recherche, setRecherche] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const positions = usePositionsAnnonces([propertyId], !!moi)

  const calculer = async () => {
    setErreur(null)
    setRecherche(true)
    try {
      setMoi(
        await positionNavigateur(
          "Keyli n'a pas accès à votre position. Autorisez la localisation dans votre navigateur pour voir la distance.",
        ),
      )
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setRecherche(false)
    }
  }

  const bien = positions.data?.get(propertyId)
  const distance = moi && bien ? libelleDistance(distanceKm(moi, bien)) : null
  const message = erreur ?? (positions.error ? messageErreur(positions.error) : null)
  const attente = recherche || (!!moi && positions.isFetching)

  return (
    <div className="space-y-2" aria-live="polite">
      {distance ? (
        <p className="flex items-center gap-2 text-sm font-semibold">
          <LocateFixed className="h-4 w-4 shrink-0 text-turquoise" aria-hidden />
          <span>
            {distance} de vous <span className="font-normal text-muted-foreground">(en ligne droite)</span>
          </span>
        </p>
      ) : (
        <button
          type="button"
          onClick={() => (moi ? void positions.refetch() : void calculer())}
          disabled={attente}
          className="inline-flex min-h-10 items-center gap-2 rounded-pill border-2 border-turquoise px-4 text-sm font-semibold transition-colors hover:bg-turquoise/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          <LocateFixed className={cn('h-4 w-4 text-turquoise', attente && 'animate-pulse')} aria-hidden />
          {attente ? 'Calcul de la distance…' : 'À quelle distance de moi ?'}
        </button>
      )}
      {message && <Alert variant="erreur">{message}</Alert>}
    </div>
  )
}
