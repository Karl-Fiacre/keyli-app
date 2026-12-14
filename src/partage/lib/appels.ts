// Appels audio (docs/MODULES/appels.md) : règles d'affichage communes au
// web et au mobile. L'état réel d'un appel est tenu par la base
// (appels_keyli) ; ces fonctions ne font que le présenter.

// Durée de sonnerie, identique à expirer_appels_keyli()
export const SONNERIE_MS = 45_000

export type StatutAppel = 'sonne' | 'en_cours' | 'termine' | 'refuse' | 'manque' | 'annule'

export interface AppelLigne {
  id: string
  appelant_id: string
  appele_id: string
  property_id: string | null
  canal: string
  statut: string
  created_at: string
  decroche_at: string | null
  fin_at: string | null
}

// Accès à la conversation audio, délivré par la fonction appel-agora
export interface AccesAppel {
  appel: AppelLigne
  appId: string
  canal: string
  uid: number
  jeton: string
}

export const appelOuvert = (statut: string) => statut === 'sonne' || statut === 'en_cours'

// Appel qui sonne pour moi, et encore dans les 45 s
export function appelEntrantActif(appel: AppelLigne | null | undefined, moi: string | undefined, maintenant = Date.now()) {
  return (
    !!appel &&
    !!moi &&
    appel.appele_id === moi &&
    appel.statut === 'sonne' &&
    maintenant - new Date(appel.created_at).getTime() < SONNERIE_MS
  )
}

// 65 → « 1:05 » ; 3725 → « 1:02:05 »
export function dureeAppel(secondes: number): string {
  const s = Math.max(0, Math.floor(secondes))
  const deux = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${deux(m)}:${deux(s % 60)}` : `${m}:${deux(s % 60)}`
}

// Texte affiché quand l'appel s'arrête, du point de vue de chacun
export function libelleFinAppel(statut: string, jeSuisAppelant: boolean): string {
  switch (statut) {
    case 'termine':
      return 'Appel terminé'
    case 'refuse':
      return 'Appel refusé'
    case 'manque':
      return jeSuisAppelant ? 'Pas de réponse' : 'Appel manqué'
    case 'annule':
      return jeSuisAppelant ? 'Appel annulé' : 'Appel manqué'
    default:
      return 'Appel terminé'
  }
}

// Texte de l'écran pendant l'appel
export function libelleEtatAppel(statut: string, jeSuisAppelant: boolean, connecte: boolean): string {
  if (statut === 'sonne') return jeSuisAppelant ? 'Appel en cours…' : 'Appel entrant'
  if (statut === 'en_cours') return connecte ? 'En communication' : 'Connexion…'
  return libelleFinAppel(statut, jeSuisAppelant)
}
