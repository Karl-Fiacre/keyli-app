import type { FiltresRecherche, TriRecherche } from '@/partage/hooks/useRecherche'
import type { StatutBien, TypeBien } from '@/partage/hooks/useAnnonces'
import { TYPES_BIEN } from '@/partage/lib/validation'
import { aujourdhuiIso, isoValide } from '@/partage/lib/sejour'

// Filtres de recherche ↔ paramètres d'URL : une recherche se partage et se
// retrouve avec le bouton « retour » du navigateur.

const TRIS: TriRecherche[] = ['pertinence', 'recent', 'prix_croissant', 'prix_decroissant']

// Recherche par rayon (décision du porteur, 2026-11-14) : rayons proposés,
// 5 km par défaut. La base accepte de 0,5 à 20 km.
export const RAYONS_KM = [1, 3, 5, 10] as const
export const RAYON_DEFAUT_KM = 5

export interface PointGps {
  lat: number
  lng: number
}

// Distance en ligne droite entre deux points (formule de haversine)
export function distanceKm(a: PointGps, b: PointGps): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)))
}

// Distance d'un résultat, toujours approximative : « à environ 2,5 km »
export function libelleDistance(km: number | null | undefined): string | null {
  if (km === null || km === undefined || !Number.isFinite(Number(km))) return null
  const arrondi = Math.max(0.5, Math.round(Number(km) * 2) / 2)
  return `à environ ${String(arrondi).replace('.', ',')} km`
}

export const LIBELLES_TRI: Record<TriRecherche, string> = {
  pertinence: "Vérifiées d'abord",
  recent: 'Plus récentes',
  prix_croissant: 'Prix croissant',
  prix_decroissant: 'Prix décroissant',
}

const nombre = (v: string | null) => {
  if (!v) return undefined
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

export function lireFiltres(p: URLSearchParams): FiltresRecherche {
  const statut = p.get('statut')
  const type = p.get('type')
  const tri = p.get('tri') as TriRecherche | null
  const meuble = p.get('meuble')
  // Dates de séjour : ignorées si invalides, passées ou dans le désordre
  const arrivee = p.get('arrivee')
  const depart = p.get('depart')
  const datesValides = isoValide(arrivee) && isoValide(depart) && arrivee >= aujourdhuiIso() && depart > arrivee
  const voyageurs = nombre(p.get('voyageurs'))
  return {
    sejour: p.get('sejour') === '1' || datesValides ? true : undefined,
    arrivee: datesValides ? arrivee : undefined,
    depart: datesValides ? depart : undefined,
    voyageurs: voyageurs && voyageurs >= 1 ? Math.floor(voyageurs) : undefined,
    statut: statut === 'a_louer' || statut === 'a_vendre' ? (statut as StatutBien) : undefined,
    type: type && (TYPES_BIEN as readonly string[]).includes(type) ? (type as TypeBien) : undefined,
    commune: p.get('commune') || undefined,
    quartier: p.get('quartier') || undefined,
    prixMin: nombre(p.get('prix_min')),
    prixMax: nombre(p.get('prix_max')),
    piecesMin: nombre(p.get('pieces')),
    meuble: meuble === 'oui' ? true : meuble === 'non' ? false : undefined,
    avantages: p.getAll('avantage'),
    tri: tri && TRIS.includes(tri) ? tri : 'pertinence',
    page: Math.max(1, Math.floor(nombre(p.get('page')) ?? 1)),
  }
}

export function ecrireFiltres(f: FiltresRecherche): URLSearchParams {
  const p = new URLSearchParams()
  if (f.statut) p.set('statut', f.statut)
  if (f.type) p.set('type', f.type)
  if (f.commune) p.set('commune', f.commune)
  if (f.quartier) p.set('quartier', f.quartier)
  if (f.prixMin !== undefined) p.set('prix_min', String(f.prixMin))
  if (f.prixMax !== undefined) p.set('prix_max', String(f.prixMax))
  if (f.piecesMin !== undefined) p.set('pieces', String(f.piecesMin))
  if (f.meuble !== undefined) p.set('meuble', f.meuble ? 'oui' : 'non')
  f.avantages.forEach((a) => p.append('avantage', a))
  if (f.sejour) p.set('sejour', '1')
  if (f.arrivee && f.depart) {
    p.set('arrivee', f.arrivee)
    p.set('depart', f.depart)
  }
  if (f.voyageurs) p.set('voyageurs', String(f.voyageurs))
  if (f.tri !== 'pertinence') p.set('tri', f.tri)
  if (f.page > 1) p.set('page', String(f.page))
  return p
}

// Nombre de filtres actifs (hors tri et page), pour le bouton « Filtres »
export function nombreFiltresActifs(f: FiltresRecherche): number {
  return (
    [
      f.statut,
      f.type,
      f.commune,
      f.quartier,
      f.prixMin,
      f.prixMax,
      f.piecesMin,
      f.meuble,
      f.sejour,
      f.arrivee,
      f.voyageurs,
      f.autour,
    ].filter((v) => v !== undefined).length +
    f.avantages.length +
    (f.types?.length ? 1 : 0)
  )
}

// ------------------------------------------------------------
// Alertes de recherche (search_alerts_keyli.criteres)
// Clés acceptées par la base (criteres_alerte_valides_keyli) : commune_id,
// quartier_id, type, status, prix_min, prix_max, rooms_min, furnished.
// Les équipements (avantages) ne font pas partie des critères d'alerte.
// ------------------------------------------------------------
export type CriteresAlerte = Partial<{
  commune_id: string
  quartier_id: string
  type: TypeBien
  status: StatutBien
  prix_min: number
  prix_max: number
  rooms_min: number
  furnished: boolean
}>

export function criteresAlerte(f: FiltresRecherche): CriteresAlerte {
  const c: CriteresAlerte = {}
  if (f.commune) c.commune_id = f.commune
  if (f.quartier) c.quartier_id = f.quartier
  if (f.type) c.type = f.type
  if (f.statut) c.status = f.statut
  if (f.prixMin !== undefined) c.prix_min = f.prixMin
  if (f.prixMax !== undefined) c.prix_max = f.prixMax
  if (f.piecesMin !== undefined) c.rooms_min = f.piecesMin
  if (f.meuble !== undefined) c.furnished = f.meuble
  return c
}

// Même alerte = mêmes critères, quel que soit l'ordre des clés
export function memesCriteres(a: Record<string, unknown>, b: Record<string, unknown>) {
  const cles = (o: Record<string, unknown>) => Object.keys(o).filter((k) => o[k] !== undefined && o[k] !== null)
  const ka = cles(a)
  const kb = cles(b)
  return ka.length === kb.length && ka.every((k) => String(a[k]) === String(b[k]))
}

// État du bouton « Créer une alerte » (web et mobile) : critères retenus,
// alerte identique déjà enregistrée, et conseil à afficher. Les équipements
// ne font pas partie des critères d'alerte.
export interface AlerteExistante {
  id: string
  actif: boolean
  criteres: unknown
}

export function etatBoutonAlerte<A extends AlerteExistante>(f: FiltresRecherche, alertes: readonly A[]) {
  const criteres = criteresAlerte(f)
  const vide = Object.keys(criteres).length === 0
  const existante = alertes.find((a) =>
    memesCriteres(a.criteres as Record<string, unknown>, criteres as Record<string, unknown>),
  )
  const conseil = vide
    ? f.avantages.length > 0
      ? 'Les équipements ne suffisent pas : ajoutez un lieu, un type ou un prix.'
      : 'Choisissez au moins un filtre pour créer une alerte.'
    : !existante && f.avantages.length > 0
      ? "Les équipements choisis ne sont pas pris en compte par l'alerte."
      : null
  return { criteres, vide, existante, conseil }
}

// Filtres de recherche correspondant à une alerte (web : lien « Voir » ;
// mobile : ouverture de l'onglet Recherche)
export function filtresDepuisAlerte(c: Record<string, unknown>): FiltresRecherche {
  const texte = (v: unknown) => (typeof v === 'string' ? v : undefined)
  const nombre = (v: unknown) => (typeof v === 'number' ? v : undefined)
  const statut = texte(c.status)
  const type = texte(c.type)
  return {
    commune: texte(c.commune_id),
    quartier: texte(c.quartier_id),
    type: type && (TYPES_BIEN as readonly string[]).includes(type) ? (type as TypeBien) : undefined,
    statut: statut === 'a_louer' || statut === 'a_vendre' ? statut : undefined,
    prixMin: nombre(c.prix_min),
    prixMax: nombre(c.prix_max),
    piecesMin: nombre(c.rooms_min),
    meuble: typeof c.furnished === 'boolean' ? c.furnished : undefined,
    avantages: [],
    tri: 'pertinence',
    page: 1,
  }
}

// Ouvrir la recherche correspondant à une alerte
export function rechercheDepuisAlerte(c: Record<string, unknown>): string {
  return `/recherche?${ecrireFiltres(filtresDepuisAlerte(c)).toString()}`
}
