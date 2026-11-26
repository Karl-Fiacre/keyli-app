import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// Quitte l'application courante pour la même page sur une autre adresse :
// - site public → console d'administration (/admin/...) ;
// - console → site public (fiche d'annonce, mot de passe oublié…).
// Les deux applications ont des sessions séparées (une par adresse).
export function Redirection({ vers }: { vers: string }) {
  const { pathname, search, hash } = useLocation()
  const cible = `${vers}${pathname}${search}${hash}`

  useEffect(() => {
    window.location.replace(cible)
  }, [cible])

  return (
    <p className="container py-16 text-center text-muted-foreground">
      Redirection… <a href={cible} className="font-semibold text-primary-glow hover:underline">Continuer</a>
    </p>
  )
}
