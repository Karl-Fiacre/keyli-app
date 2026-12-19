import { erreurKeyli } from '@/partage/lib/erreurs'
import type { PointGps } from '@/partage/lib/recherche'

// Position actuelle donnée par le navigateur (« Autour de moi », distance
// jusqu'à un logement). Elle reste en mémoire dans la page : jamais dans
// l'URL, jamais enregistrée.
export function positionNavigateur(messageRefus: string): Promise<PointGps> {
  return new Promise((resoudre, rejeter) => {
    if (!('geolocation' in navigator)) {
      rejeter(erreurKeyli('Votre navigateur ne permet pas de connaître votre position.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resoudre({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) =>
        rejeter(
          erreurKeyli(
            e.code === e.PERMISSION_DENIED
              ? messageRefus
              : "Votre position n'a pas pu être déterminée. Réessayez dans un instant.",
          ),
        ),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 },
    )
  })
}
