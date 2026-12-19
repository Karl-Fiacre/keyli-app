import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import type { Database } from '@/integrations/supabase/types'
import { erreurKeyli } from '@/partage/lib/erreurs'
import type { CategoriePersonnel, DonneesPersonnel } from '@/partage/lib/validation'

// Équipe Keyli (docs/MODULES/admin.md, « Équipe ») : tout est réservé au
// super_admin et journalisé par la base.
type LigneEquipe = Database['public']['Functions']['equipe_keyli']['Returns'][number]

export type StatutPersonnel = 'actif' | 'pause' | 'parti'

// Les types générés ignorent les colonnes vides d'une fonction : `id` est
// nul pour un admin qui n'a pas encore de fiche.
export type MembreEquipe = Omit<
  LigneEquipe,
  'id' | 'user_id' | 'telephone' | 'email' | 'fonction' | 'date_entree' | 'note' | 'role_compte' | 'derniere_connexion' | 'categorie' | 'statut'
> & {
  id: string | null
  user_id: string | null
  telephone: string | null
  email: string | null
  fonction: string | null
  date_entree: string | null
  note: string | null
  role_compte: LigneEquipe['role_compte'] | null
  derniere_connexion: string | null
  categorie: CategoriePersonnel
  statut: StatutPersonnel
}

export const LIBELLES_CATEGORIE_PERSONNEL: Record<CategoriePersonnel, string> = {
  terrain: 'Équipe de terrain',
  personnel: 'Personnel',
  admin: 'Admin',
}

export const LIBELLES_STATUT_PERSONNEL: Record<StatutPersonnel, string> = {
  actif: 'Actif',
  pause: 'En pause',
  parti: 'Parti',
}

const CLE = ['admin', 'equipe']

export function useEquipe(actif: boolean) {
  return useQuery({
    queryKey: CLE,
    enabled: actif,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('equipe_keyli')
      if (error) throw error
      return data as MembreEquipe[]
    },
  })
}

// Journal des actions de l'équipe (200 dernières)
export function useJournalEquipe() {
  return useQuery({
    queryKey: ['admin', 'journal'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('journal_equipe_keyli', { p_limite: 200 })
      if (error) throw error
      return data
    },
  })
}

// Compte introuvable (P0002) : message de la base affiché tel quel
function verifier(error: { code?: string; message: string } | null) {
  if (!error) return
  throw error.code === 'P0002' ? erreurKeyli(error.message) : error
}

export function useEnregistrerPersonnel() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, d }: { id: string | null; d: DonneesPersonnel }) => {
      const { error } = await supabase.rpc('super_admin_enregistrer_personnel_keyli', {
        // `null` attendu par la base pour une création ou un champ vide
        p_id: id as string,
        p_prenom: d.prenom,
        p_nom: d.nom,
        p_telephone: d.telephone,
        p_email: d.email,
        p_categorie: d.categorie,
        p_fonction: d.fonction,
        p_villes: d.villes,
        p_date_entree: (d.dateEntree || null) as string,
        p_note: d.note,
      })
      verifier(error)
    },
    onSuccess: () => client.invalidateQueries({ queryKey: CLE }),
  })
}

export type ActionPersonnel = { id: string } & (
  | { action: 'donner_acces' | 'retirer_acces' }
  | { action: 'statut'; statut: StatutPersonnel }
)

export function useActionPersonnel() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (a: ActionPersonnel) => {
      const { error } =
        a.action === 'statut'
          ? await supabase.rpc('super_admin_statut_personnel_keyli', { p_id: a.id, p_statut: a.statut })
          : a.action === 'donner_acces'
            ? await supabase.rpc('super_admin_donner_acces_admin_keyli', { p_id: a.id })
            : await supabase.rpc('super_admin_retirer_acces_admin_keyli', { p_id: a.id })
      verifier(error)
    },
    onSuccess: () => client.invalidateQueries({ queryKey: CLE }),
  })
}
