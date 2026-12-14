import { createContext, useContext } from 'react'

// Contexte des appels audio web (FournisseurAppels.tsx) : les pages lancent
// un appel par useAppelsWeb().appeler
export interface ContexteAppels {
  appeler: (p: { interlocuteur: string; propertyId: string | null; nom: string }) => void
  lancement: { enCours: boolean; erreur: string | null }
  occupe: boolean
}

export const Contexte = createContext<ContexteAppels | null>(null)

export function useAppelsWeb(): ContexteAppels {
  const c = useContext(Contexte)
  if (!c) throw new Error('useAppelsWeb hors de FournisseurAppels')
  return c
}
