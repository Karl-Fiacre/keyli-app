import { describe, expect, it } from 'vitest'
import { etapesUtiles, PARCOURS, placerBulle } from './guideVisite'

const AUCUNE = new Set<string>()

describe('parcours du guide', () => {
  it('propose le compte au visiteur, pas à une personne connectée', () => {
    expect(etapesUtiles('chercheur', false, AUCUNE).at(-1)?.id).toBe('compte')
    expect(etapesUtiles('chercheur', true, AUCUNE).some((e) => e.id === 'compte')).toBe(false)
  })
  it('retire les étapes dont l’élément est absent, sans trou dans les numéros', () => {
    const etapes = etapesUtiles('chercheur', false, new Set(['vue']))
    expect(etapes).toHaveLength(PARCOURS.chercheur.length - 1)
    expect(etapes[2].id).toBe('filtres')
  })
  it('ne revient jamais sur une page déjà quittée', () => {
    for (const etapes of Object.values(PARCOURS)) {
      const pages = etapes.map((e) => e.page).filter((p, i, t) => p !== t[i - 1])
      expect(new Set(pages).size).toBe(pages.length)
    }
  })
})

describe('place de la bulle', () => {
  const bulle = { l: 340, h: 200 }
  const bureau = { l: 1280, h: 720 }
  const telephone = { l: 360, h: 640 }

  it('sous l’élément quand il y a la place', () => {
    expect(placerBulle({ x: 500, y: 100, l: 200, h: 60 }, bulle, bureau)).toMatchObject({ y: 182, cote: 'dessous' })
  })
  it('à côté d’une colonne haute', () => {
    expect(placerBulle({ x: 40, y: 60, l: 320, h: 640 }, bulle, bureau).cote).toBe('droite')
    expect(placerBulle({ x: 900, y: 60, l: 340, h: 640 }, bulle, bureau).cote).toBe('gauche')
  })
  it('au-dessus d’un élément en bas d’un téléphone', () => {
    expect(placerBulle({ x: 20, y: 500, l: 320, h: 100 }, bulle, telephone).cote).toBe('dessus')
  })
  it('reste entière à l’écran dans tous les cas', () => {
    for (const ecran of [bureau, telephone])
      for (let x = -50; x < ecran.l; x += 70)
        for (let y = -50; y < ecran.h; y += 70)
          for (const h of [40, 300, 900]) {
            const p = placerBulle({ x, y, l: 120, h }, { ...bulle, l: Math.min(340, ecran.l - 24) }, ecran)
            expect(p.x).toBeGreaterThanOrEqual(12)
            expect(p.y).toBeGreaterThanOrEqual(12)
            expect(p.x + Math.min(340, ecran.l - 24)).toBeLessThanOrEqual(ecran.l - 12)
            expect(p.y + bulle.h).toBeLessThanOrEqual(ecran.h - 12)
          }
  })
})
