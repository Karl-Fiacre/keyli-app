import type { Database } from '@/integrations/supabase/types'

// Disponibilité d'un bien (docs/MODULES/disponibilite.md). La base décide de
// ce qui est au catalogue ; ces fonctions ne font que choisir quoi afficher.

export type Disponibilite = Database['public']['Enums']['disponibilite_bien_keyli']

export interface AnnonceSuivie {
  status: Database['public']['Enums']['property_status_keyli']
  archived_at: string | null
  disponibilite: Disponibilite
}

export type EtatAnnonce = 'en_ligne' | 'masquee' | 'indisponible' | 'vendu' | 'archivee'

export const LIBELLES_ETAT: Record<EtatAnnonce, string> = {
  en_ligne: 'En ligne',
  masquee: 'Masquée',
  indisponible: 'Indisponible',
  vendu: 'Vendu',
  archivee: 'Archivée',
}

// État affiché à l'annonceur. masquee : aucun abonnement en cours
export function etatAnnonce(a: AnnonceSuivie, masquee = false): EtatAnnonce {
  if (a.disponibilite === 'vendu') return 'vendu'
  if (a.archived_at) return 'archivee'
  if (a.disponibilite === 'indisponible') return 'indisponible'
  return masquee ? 'masquee' : 'en_ligne'
}

export interface ActionDisponibilite {
  vers: Disponibilite
  libelle: string
  // Question posée avant d'agir (null : action immédiate)
  confirmation: string | null
}

// Changements proposés à l'annonceur, selon l'état du bien
export function actionsDisponibilite(a: AnnonceSuivie): ActionDisponibilite[] {
  const vendre: ActionDisponibilite = {
    vers: 'vendu',
    libelle: 'Marquer comme vendu',
    confirmation: 'Les chercheurs ne verront plus du tout cette annonce, même avec son lien.',
  }
  if (a.disponibilite === 'vendu') {
    return [
      {
        vers: 'disponible',
        libelle: 'Remettre en vente',
        confirmation: 'Cette remise en vente compte comme une nouvelle annonce de votre forfait.',
      },
    ]
  }
  if (a.archived_at) return []
  const actions: ActionDisponibilite[] = [
    a.disponibilite === 'indisponible'
      ? { vers: 'disponible', libelle: 'Remettre disponible', confirmation: null }
      : { vers: 'indisponible', libelle: 'Rendre indisponible', confirmation: null },
  ]
  if (a.status === 'a_vendre') actions.push(vendre)
  return actions
}
