import type { PointGps } from '@/partage/lib/recherche'

// Regroupement des annonces sur la carte (web et mobile) : les repères qui se
// recouvriraient à l'écran deviennent une seule pastille « 17 annonces ».
// Calcul en pixels (projection des cartes Google, tuiles de 256 px).

// Au-delà, la position approximative n'a plus de sens
export const ZOOM_MAX_CARTE = 16

export interface GroupeCarte<T> {
  // Position du premier élément : deux pastilles ne se recouvrent jamais
  position: PointGps
  elements: T[]
}

function versPixels({ lat, lng }: PointGps, zoom: number) {
  const monde = 256 * 2 ** zoom
  const s = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999)
  return {
    x: ((lng + 180) / 360) * monde,
    y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * monde,
  }
}

// Encombrement d'un repère, en pixels
const PASTILLE = { largeur: 90, hauteur: 38 }

export function regrouperPoints<T>(
  points: Array<{ element: T; position: PointGps }>,
  zoom: number,
  taille = PASTILLE,
): GroupeCarte<T>[] {
  const groupes: Array<GroupeCarte<T> & { x: number; y: number }> = []
  for (const { element, position } of points) {
    const { x, y } = versPixels(position, zoom)
    const proche = groupes.find((g) => Math.abs(g.x - x) < taille.largeur && Math.abs(g.y - y) < taille.hauteur)
    if (proche) proche.elements.push(element)
    else groupes.push({ position, elements: [element], x, y })
  }
  return groupes.map(({ position, elements }) => ({ position, elements }))
}

// Zoom d'une carte à partir de la largeur affichée (react-native-maps ne
// donne que l'étendue en degrés)
export const zoomDepuisEtendue = (largeurPx: number, etendueLng: number) =>
  Math.log2((largeurPx * 360) / (256 * Math.max(etendueLng, 1e-6)))
