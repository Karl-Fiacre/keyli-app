// Appels audio (docs/MODULES/appels.md) — hooks communs au web et au
// mobile. La base décide (lancer_appel_keyli…) ; le son passe par Agora,
// branché par chaque plateforme (web : agora-rtc-sdk-ng, mobile :
// react-native-agora) avec le jeton rendu par la fonction appel-agora.
import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import { useSession } from '@/partage/hooks/useSession'
import { appelEntrantActif, libelleFinAppel, SONNERIE_MS, type AccesAppel, type AppelLigne } from '@/partage/lib/appels'

const COLONNES = 'id, appelant_id, appele_id, property_id, canal, statut, created_at, decroche_at, fin_at'

// La fonction renvoie { erreur } avec un code HTTP : ce message est remonté
async function fonctionAppel(corps: Record<string, unknown>): Promise<AccesAppel> {
  const { data, error } = await supabase.functions.invoke<AccesAppel>('appel-agora', { body: corps })
  if (error) {
    const contexte = (error as { context?: Response }).context
    const detail = contexte && typeof contexte.json === 'function' ? await contexte.json().catch(() => null) : null
    throw new Error(detail?.erreur ?? 'Appel impossible pour le moment. Réessayez.')
  }
  if (!data) throw new Error('Appel impossible pour le moment. Réessayez.')
  return data
}

// Appeler son interlocuteur depuis une conversation
export function useLancerAppel() {
  return useMutation({
    mutationFn: ({ interlocuteur, propertyId }: { interlocuteur: string; propertyId: string | null }) =>
      fonctionAppel({ action: 'lancer', interlocuteur, propertyId }),
  })
}

// Décrocher : la base passe l'appel « en cours », puis le jeton est délivré.
// Trop tard (45 s, ou l'appelant a raccroché) : message clair.
export function useDecrocher() {
  return useMutation({
    mutationFn: async (appel: string) => {
      const { data, error } = await supabase.rpc('repondre_appel_keyli', { p_appel: appel, p_accepte: true })
      if (error) throw error
      if (data.statut !== 'en_cours') throw new Error(libelleFinAppel(data.statut, false))
      return fonctionAppel({ action: 'jeton', appel })
    },
  })
}

export function useRefuserAppel() {
  return useMutation({
    mutationFn: async (appel: string) => {
      const { error } = await supabase.rpc('repondre_appel_keyli', { p_appel: appel, p_accepte: false })
      if (error) throw error
    },
  })
}

// Raccrocher (ou annuler avant la réponse) ; sans effet sur un appel fini
export function useRaccrocher() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (appel: string) => {
      const { data, error } = await supabase.rpc('terminer_appel_keyli', { p_appel: appel })
      if (error) throw error
      return data as AppelLigne
    },
    // L'écran passe aussitôt à « terminé », sans attendre le temps réel
    onSuccess: (ligne) => client.setQueryData(['appel', ligne.id], ligne),
  })
}

// Suivi en temps réel d'un appel (l'autre décroche, refuse, raccroche)
export function useAppel(id: string | null | undefined) {
  const client = useQueryClient()
  useEffect(() => {
    if (!id) return
    const canal = supabase
      .channel(`appel-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'appels_keyli', filter: `id=eq.${id}` }, (e) =>
        client.setQueryData(['appel', id], e.new as AppelLigne),
      )
      .subscribe()
    return () => {
      void supabase.removeChannel(canal)
    }
  }, [id, client])
  return useQuery({
    queryKey: ['appel', id],
    enabled: !!id,
    // Filet de sécurité si le temps réel tombe (réseau mobile)
    refetchInterval: 5_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('appels_keyli').select(COLONNES).eq('id', id as string).single()
      if (error) throw error
      return data as AppelLigne
    },
  })
}

// Appel qui sonne pour le compte connecté (un seul à la fois, règle en base),
// avec le nom affiché de l'appelant. À monter une fois (mise en page).
export function useAppelEntrant() {
  const { session } = useSession()
  const moi = session?.user.id
  const client = useQueryClient()
  // Horloge : l'appel disparaît de lui-même après 45 s sans réponse
  const [maintenant, setMaintenant] = useState(() => Date.now())

  useEffect(() => {
    if (!moi) return
    const canal = supabase
      .channel(`appels-entrants-${moi}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appels_keyli', filter: `appele_id=eq.${moi}` }, () =>
        client.invalidateQueries({ queryKey: ['appel-entrant', moi] }),
      )
      .subscribe()
    return () => {
      void supabase.removeChannel(canal)
    }
  }, [moi, client])

  const requete = useQuery({
    queryKey: ['appel-entrant', moi],
    enabled: !!moi,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('appels_keyli')
        .select(COLONNES)
        .eq('appele_id', moi as string)
        .eq('statut', 'sonne')
        .gt('created_at', new Date(Date.now() - SONNERIE_MS).toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) throw error
      if (!data) return null
      const { data: profil } = await supabase
        .from('profils_publics_keyli')
        .select('nom_affiche, photo_url')
        .eq('user_id', data.appelant_id)
        .maybeSingle()
      return { appel: data as AppelLigne, nom: profil?.nom_affiche ?? 'Un utilisateur Keyli', photo: profil?.photo_url ?? null }
    },
  })

  const actif = appelEntrantActif(requete.data?.appel, moi, maintenant)
  useEffect(() => {
    if (!requete.data) return
    const t = setInterval(() => setMaintenant(Date.now()), 1_000)
    return () => clearInterval(t)
  }, [requete.data])

  return actif ? requete.data : null
}
