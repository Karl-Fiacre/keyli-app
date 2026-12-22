import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import type { Disponibilite } from '@/partage/lib/disponibilite'
import { aujourdhuiIso } from '@/partage/lib/sejour'

// Disponibilité des biens et nuits fermées par l'hôte
// (docs/MODULES/disponibilite.md). Toutes les règles sont en base.

export function useChangerDisponibilite() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (p: { id: string; vers: Disponibilite; accepteDepassement?: boolean }) => {
      const { error } = await supabase.rpc('changer_disponibilite_keyli', {
        p_property: p.id,
        p_disponibilite: p.vers,
        p_accepte_depassement: p.accepteDepassement ?? false,
      })
      if (error) throw error
    },
    onSettled: (_d, _e, p) => {
      client.invalidateQueries({ queryKey: ['mes-annonces'] })
      client.invalidateQueries({ queryKey: ['etat-publication'] })
      client.invalidateQueries({ queryKey: ['fiche-annonce', p.id] })
    },
  })
}

// Fermetures en cours ou à venir (l'hôte seul les lit)
export function useFermetures(propertyId: string) {
  return useQuery({
    queryKey: ['fermetures-sejour', propertyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fermetures_sejour_keyli')
        .select('id, chambre_id, date_debut, date_fin, nb_chambres, types_chambres_keyli(nom)')
        .eq('property_id', propertyId)
        .gt('date_fin', aujourdhuiIso())
        .order('date_debut')
        .order('id')
      if (error) throw error
      return data
    },
  })
}

function useInvaliderFermetures(propertyId: string) {
  const client = useQueryClient()
  return () => {
    client.invalidateQueries({ queryKey: ['fermetures-sejour', propertyId] })
    client.invalidateQueries({ queryKey: ['nuits-completes', propertyId] })
    client.invalidateQueries({ queryKey: ['devis-sejour'] })
  }
}

export function useFermerNuits(propertyId: string) {
  const invalider = useInvaliderFermetures(propertyId)
  return useMutation({
    // debut : première nuit fermée ; fin : jour de réouverture
    mutationFn: async (f: { chambreId: string | null; debut: string; fin: string; chambres: number }) => {
      const { error } = await supabase.from('fermetures_sejour_keyli').insert({
        property_id: propertyId,
        chambre_id: f.chambreId,
        date_debut: f.debut,
        date_fin: f.fin,
        nb_chambres: f.chambres,
      })
      if (error) throw error
    },
    onSettled: invalider,
  })
}

export function useRouvrirNuits(propertyId: string) {
  const invalider = useInvaliderFermetures(propertyId)
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('fermetures_sejour_keyli').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: invalider,
  })
}
