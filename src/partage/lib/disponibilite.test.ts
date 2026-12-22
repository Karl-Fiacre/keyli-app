import { describe, expect, it } from 'vitest'
import { actionsDisponibilite, etatAnnonce, type AnnonceSuivie } from './disponibilite'

const bien = (p: Partial<AnnonceSuivie> = {}): AnnonceSuivie => ({
  status: 'a_louer',
  archived_at: null,
  disponibilite: 'disponible',
  ...p,
})
const vers = (a: AnnonceSuivie) => actionsDisponibilite(a).map((x) => x.vers)

describe('etatAnnonce', () => {
  it('distingue en ligne et masquée faute d’abonnement', () => {
    expect(etatAnnonce(bien())).toBe('en_ligne')
    expect(etatAnnonce(bien(), true)).toBe('masquee')
  })
  it('affiche « indisponible » même sans abonnement', () => {
    expect(etatAnnonce(bien({ disponibilite: 'indisponible' }), true)).toBe('indisponible')
  })
  it('ne confond pas un bien vendu et une annonce archivée', () => {
    const archived_at = '2026-12-22T10:00:00Z'
    expect(etatAnnonce(bien({ archived_at }))).toBe('archivee')
    expect(etatAnnonce(bien({ archived_at, status: 'a_vendre', disponibilite: 'vendu' }))).toBe('vendu')
  })
})

describe('actionsDisponibilite', () => {
  it('ne propose « vendu » que pour un bien à vendre', () => {
    expect(vers(bien())).toEqual(['indisponible'])
    expect(vers(bien({ status: 'a_vendre' }))).toEqual(['indisponible', 'vendu'])
  })
  it('permet de revenir au catalogue', () => {
    expect(vers(bien({ disponibilite: 'indisponible' }))).toEqual(['disponible'])
    expect(vers(bien({ status: 'a_vendre', archived_at: 'x', disponibilite: 'vendu' }))).toEqual(['disponible'])
  })
  it('ne propose rien pour une annonce archivée', () => {
    expect(vers(bien({ archived_at: 'x' }))).toEqual([])
  })
  it('demande confirmation avant une vente', () => {
    const vente = actionsDisponibilite(bien({ status: 'a_vendre' })).find((a) => a.vers === 'vendu')
    expect(vente?.confirmation).toBeTruthy()
  })
})
