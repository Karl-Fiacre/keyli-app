import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useSession } from '@/partage/hooks/useSession'
import { EVENEMENT_GUIDE, guideDejaVu, marquerGuideVu } from '@/lib/guideVisite'
import { EVENEMENT_CHOIX_CONSENTEMENT, lireConsentement, suiviConfigure } from '@/lib/suivi'

const GuideVisite = lazy(() => import('@/components/guide/GuideVisite'))

// Le guide laisse d'abord jouer l'ouverture de la bannière
const DELAI_OUVERTURE = 2200

// Ouvre le guide de visite : tout seul à la première visite de l'accueil
// (visiteur non connecté, après le choix sur les cookies), ou à la demande
// (accueil, aide, pied de page). Son code n'est chargé qu'à ce moment.
export function DeclencheurGuide() {
  const { pathname } = useLocation()
  const { session, chargement } = useSession()
  const [ouvert, setOuvert] = useState(false)
  // Change à chaque ouverture : le guide repart du début
  const [ouverture, setOuverture] = useState(0)
  const [cookiesRegles, setCookiesRegles] = useState(() => !suiviConfigure() || lireConsentement() !== null)

  const ouvrir = useCallback(() => {
    setOuverture((n) => n + 1)
    setOuvert(true)
  }, [])
  const fermer = useCallback(() => {
    marquerGuideVu()
    setOuvert(false)
  }, [])

  useEffect(() => {
    const regler = () => setCookiesRegles(true)
    window.addEventListener(EVENEMENT_GUIDE, ouvrir)
    window.addEventListener(EVENEMENT_CHOIX_CONSENTEMENT, regler)
    return () => {
      window.removeEventListener(EVENEMENT_GUIDE, ouvrir)
      window.removeEventListener(EVENEMENT_CHOIX_CONSENTEMENT, regler)
    }
  }, [ouvrir])

  const automatique = pathname === '/' && !chargement && !session && cookiesRegles
  useEffect(() => {
    if (!automatique || guideDejaVu()) return
    const attente = setTimeout(ouvrir, DELAI_OUVERTURE)
    return () => clearTimeout(attente)
  }, [automatique, ouvrir])

  if (!ouvert) return null
  return (
    <Suspense fallback={null}>
      <GuideVisite key={ouverture} onFermer={fermer} />
    </Suspense>
  )
}
