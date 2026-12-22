import { useEffect, useRef } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import { useSession } from '@/partage/hooks/useSession'
import type { StatutBien, TypeBien } from '@/partage/hooks/useAnnonces'
import type { Database } from '@/integrations/supabase/types'
import { plateforme } from '@/plateforme'

export type TriRecherche = 'pertinence' | 'recent' | 'prix_croissant' | 'prix_decroissant'
export type TypeInteraction = Database['public']['Enums']['interaction_type_keyli']

export interface FiltresRecherche {
  statut?: StatutBien
  type?: TypeBien
  // Plusieurs types à la fois (carte « Hôtels & auberges » de l'accueil
  // mobile) : au moins un doit correspondre. Jamais écrit dans l'URL.
  types?: TypeBien[]
  commune?: string
  quartier?: string
  prixMin?: number
  prixMax?: number
  piecesMin?: number
  meuble?: boolean
  avantages: string[]
  // Séjours courts : à la nuit seulement, libres entre ces dates
  sejour?: boolean
  arrivee?: string
  depart?: string
  voyageurs?: number
  // Recherche par rayon autour d'un point (position GPS de l'utilisateur) :
  // remplace commune et quartier (règle en base). Jamais écrite dans l'URL.
  autour?: { lat: number; lng: number; rayonKm: number }
  tri: TriRecherche
  page: number
}

// Multiple de 2, 3 et 4 : la dernière ligne d'une page est toujours pleine,
// quel que soit le nombre de colonnes (demande du porteur, 2026-12-19)
export const TAILLE_PAGE = 24

// La base renvoie au plus 50 lignes par appel ; la carte, qui montre tout,
// enchaîne les lots jusqu'à ce plafond (au-delà, elle serait illisible)
const TAILLE_LOT = 50
export const PLAFOND_CARTE = 500

async function chercher(f: FiltresRecherche, limite: number, decalage: number) {
  const { data, error } = await supabase.rpc('rechercher_annonces_keyli', {
    p_statut: f.statut,
    p_type: f.type,
    p_commune: f.commune,
    p_quartier: f.quartier,
    p_prix_min: f.prixMin,
    p_prix_max: f.prixMax,
    p_pieces_min: f.piecesMin,
    p_meuble: f.meuble,
    p_avantages: f.avantages,
    p_tri: f.tri,
    p_limite: limite,
    p_decalage: decalage,
    p_sejour: f.sejour,
    p_arrivee: f.arrivee,
    p_depart: f.depart,
    p_voyageurs: f.voyageurs,
    p_lat: f.autour?.lat,
    p_lng: f.autour?.lng,
    p_rayon_km: f.autour?.rayonKm,
    p_types: f.types?.length ? f.types : undefined,
  })
  if (error) throw error
  return { annonces: data, total: Number(data[0]?.total ?? 0) }
}

// Recherche par filtres — la base filtre, trie et ne renvoie que les annonces
// visibles du public (rechercher_annonces_keyli, RLS)
// Vue liste : une page. Vue carte (toutes = true) : toutes les annonces des
// filtres, sans pages.
export function useRecherche(f: FiltresRecherche, toutes = false) {
  return useQuery({
    queryKey: ['recherche', toutes ? { ...f, page: 1 } : f, toutes],
    // Résultat précédent gardé pendant le chargement, sauf de la carte vers la
    // liste : elle afficherait un instant toutes les annonces
    placeholderData: (precedent, requete) => (!toutes && requete?.queryKey[2] ? undefined : precedent),
    queryFn: async () => {
      if (!toutes) return chercher(f, TAILLE_PAGE, (f.page - 1) * TAILLE_PAGE)
      const premier = await chercher(f, TAILLE_LOT, 0)
      const fin = Math.min(premier.total, PLAFOND_CARTE)
      const suite = []
      for (let d = TAILLE_LOT; d < fin; d += TAILLE_LOT) suite.push(chercher(f, TAILLE_LOT, d))
      const lots = [premier, ...(await Promise.all(suite))]
      return { annonces: lots.flatMap((l) => l.annonces), total: premier.total }
    },
  })
}

// Communes (filtre « commune »), liste fermée
export function useCommunes() {
  return useQuery({
    queryKey: ['communes'],
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('communes_keyli').select('id, nom').order('nom')
      if (error) throw error
      return data
    },
  })
}

// Fiche d'annonce : annonce, quartier, avantages, médias et profil public de
// l'annonceur (jamais son téléphone ni son email)
// Lecture d'une fiche : annonce complète + profil public de l'annonceur
async function chargerFiche(id: string) {
  const { data: annonce, error } = await supabase
    .from('properties_keyli')
    // Chaîne unique : le client Supabase en déduit le type du résultat
    .select(
      'id, owner_id, title, type, status, price, sejour_court, nuits_min, voyageurs_max, description, city, area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, archived_at, disponibilite, created_at, quartiers_keyli(nom, communes_keyli(nom)), property_avantages_keyli(avantages_keyli(id, libelle, categorie, ordre)), property_media_keyli(id, url, media_type, order_index)',
    )
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  if (!annonce) return null
  const { data: annonceur, error: erreurProfil } = await supabase
    .from('profils_publics_keyli')
    .select('user_id, nom_affiche, photo_url, role_keyli, verified, rating_avg, membre_depuis')
    .eq('user_id', annonce.owner_id)
    .maybeSingle()
  if (erreurProfil) throw erreurProfil
  return { annonce, annonceur }
}

export function useFicheAnnonce(id: string | undefined) {
  return useQuery({
    queryKey: ['fiche-annonce', id],
    enabled: !!id,
    queryFn: () => chargerFiche(id as string),
  })
}

// Précharge une fiche (survol ou focus d'une carte) : au clic, les données
// sont souvent déjà là et la photo de la carte rejoint directement la
// galerie de la fiche. Ignoré si la fiche est déjà en cache et récente.
export function usePrechargerFiche() {
  const client = useQueryClient()
  return (id: string) =>
    void client.prefetchQuery({
      queryKey: ['fiche-annonce', id],
      queryFn: () => chargerFiche(id),
      staleTime: 60_000,
    })
}

// Identifiant de session anonyme (statistiques de consultation,
// docs/MODULES/analytics-tracking.md) — conservé sur l'appareil
function identifiantSession(): string {
  const cle = 'keyli_session'
  const existant = plateforme.stockage.lire(cle)
  if (existant) return existant
  const nouveau = plateforme.nouvelId()
  plateforme.stockage.ecrire(cle, nouveau)
  return nouveau
}

// Événement de consultation ou de clic ; l'auteur, le quartier et les
// compteurs sont fixés par la base. Un échec ne gêne jamais la navigation.
export async function enregistrerInteraction(propertyId: string, type: TypeInteraction, source?: string) {
  await supabase.from('property_interactions_keyli').insert({
    property_id: propertyId,
    interaction_type: type,
    session_id: identifiantSession(),
    source: source ?? null,
  })
}

// Une vue par affichage de fiche (la base ignore les rafraîchissements
// rapprochés de la même session)
export function useVueAnnonce(id: string | undefined, source?: string) {
  const envoyee = useRef<string | null>(null)
  useEffect(() => {
    if (!id || envoyee.current === id) return
    envoyee.current = id
    void enregistrerInteraction(id, 'view', source)
  }, [id, source])
}

// Premier message à l'annonceur (messagerie Keyli, gratuite) : la base
// vérifie l'anti-démarchage et crée le lead
export function useContacterAnnonceur() {
  const { session } = useSession()
  return useMutation({
    mutationFn: async ({
      propertyId,
      destinataire,
      message,
    }: {
      propertyId: string
      destinataire: string
      message: string
    }) => {
      if (!session) throw new Error('Connectez-vous pour envoyer un message.')
      const { error } = await supabase.from('messages_keyli').insert({
        from_user: session.user.id,
        to_user: destinataire,
        property_id: propertyId,
        body: message,
      })
      if (error) throw error
      void enregistrerInteraction(propertyId, 'click_contact')
    },
  })
}

// Positions APPROXIMATIVES des annonces affichées (case d'environ 450 m,
// calculée par la base — la position exacte n'est jamais lisible par le
// client). Chargées seulement quand la vue carte est ouverte.
export function usePositionsAnnonces(ids: string[], actif: boolean) {
  return useQuery({
    queryKey: ['positions-annonces', ids],
    enabled: actif && ids.length > 0,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      // 50 positions au plus par appel (règle en base)
      const lots = []
      for (let d = 0; d < ids.length; d += TAILLE_LOT) lots.push(ids.slice(d, d + TAILLE_LOT))
      const reponses = await Promise.all(
        lots.map(async (lot) => {
          const { data, error } = await supabase.rpc('positions_annonces_keyli', { p_ids: lot })
          if (error) throw error
          return data
        }),
      )
      return new Map(reponses.flat().map((p) => [p.id, { lat: p.latitude, lng: p.longitude }]))
    },
  })
}
