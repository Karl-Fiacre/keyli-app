import { describe, expect, it } from 'vitest'
import {
  cheminConsole,
  libelleAction,
  pageAutorisee,
  pageDuChemin,
  PAGES_PAR_NIVEAU,
} from '@/partage/lib/accesConsole'

describe("niveaux d'accès à la console", () => {
  it('limite le terrain aux vérifications', () => {
    expect(PAGES_PAR_NIVEAU.terrain).toEqual(['verifications'])
  })
  it('limite le personnel au support et aux retours', () => {
    expect(PAGES_PAR_NIVEAU.personnel).toEqual(['support', 'retours'])
  })
  it("réserve l'argent, la technique, l'équipe et le journal au super admin", () => {
    for (const page of ['paiements', 'erreurs', 'equipe', 'journal'] as const) {
      expect(pageAutorisee('admin', page)).toBe(false)
      expect(pageAutorisee('super_admin', page)).toBe(true)
    }
  })
  it('donne au super admin toutes les pages des autres niveaux', () => {
    for (const pages of Object.values(PAGES_PAR_NIVEAU)) {
      for (const page of pages) expect(pageAutorisee('super_admin', page)).toBe(true)
    }
  })
  it("retrouve la page depuis l'adresse", () => {
    expect(pageDuChemin('/admin/')).toBe('indicateurs')
    for (const page of PAGES_PAR_NIVEAU.super_admin) expect(pageDuChemin(cheminConsole(page))).toBe(page)
    expect(pageDuChemin('/admin/inconnue')).toBeNull()
  })
  it('affiche une action inconnue sans la perdre', () => {
    expect(libelleAction('document_approved')).toBe('Document approuvé')
    expect(libelleAction('action_future')).toBe('action future')
  })
})
