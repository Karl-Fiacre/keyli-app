import { describe, expect, it } from 'vitest'
import { regrouperPoints, zoomDepuisEtendue } from '@/partage/lib/regroupementCarte'

const points = [
  { element: 'Cocody', position: { lat: 5.36, lng: -3.98 } },
  { element: 'Plateau', position: { lat: 5.32, lng: -4.02 } },
  { element: 'Korhogo', position: { lat: 9.45, lng: -5.63 } },
]

describe('regroupement des annonces sur la carte', () => {
  it('réunit les annonces voisines vues de loin', () => {
    const g = regrouperPoints(points, 7)
    expect(g.map((x) => x.elements)).toEqual([['Cocody', 'Plateau'], ['Korhogo']])
  })
  it('les sépare de près', () => {
    expect(regrouperPoints(points, 14)).toHaveLength(3)
  })
  it('garde ensemble deux annonces au même endroit, et n’en perd aucune', () => {
    const double = [...points, { element: 'Cocody 2', position: points[0].position }]
    const g = regrouperPoints(double, 16)
    expect(g).toHaveLength(3)
    expect(g.flatMap((x) => x.elements)).toHaveLength(4)
  })
  it("retrouve le zoom depuis l'étendue affichée", () => {
    expect(zoomDepuisEtendue(256, 360)).toBe(0)
    expect(zoomDepuisEtendue(512, 360 / 1024)).toBe(11)
  })
})
