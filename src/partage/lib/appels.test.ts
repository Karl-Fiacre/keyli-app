import { describe, expect, it } from 'vitest'
import {
  appelEntrantActif,
  appelOuvert,
  dureeAppel,
  libelleEtatAppel,
  libelleFinAppel,
  type AppelLigne,
} from '@/partage/lib/appels'

const t0 = Date.parse('2026-12-13T10:00:00Z')
const appel: AppelLigne = {
  id: 'x',
  appelant_id: 'a',
  appele_id: 'b',
  property_id: null,
  canal: 'keyli0',
  statut: 'sonne',
  created_at: new Date(t0).toISOString(),
  decroche_at: null,
  fin_at: null,
}

describe('appels', () => {
  it('ne fait sonner que l’appelé, pendant 45 s', () => {
    expect(appelEntrantActif(appel, 'b', t0 + 10_000)).toBe(true)
    expect(appelEntrantActif(appel, 'a', t0 + 10_000)).toBe(false)
    expect(appelEntrantActif(appel, 'b', t0 + 46_000)).toBe(false)
    expect(appelEntrantActif({ ...appel, statut: 'annule' }, 'b', t0)).toBe(false)
    expect(appelEntrantActif(null, 'b', t0)).toBe(false)
  })
  it('distingue les appels ouverts', () => {
    expect(appelOuvert('sonne')).toBe(true)
    expect(appelOuvert('en_cours')).toBe(true)
    expect(appelOuvert('manque')).toBe(false)
  })
  it('affiche la durée', () => {
    expect(dureeAppel(0)).toBe('0:00')
    expect(dureeAppel(65)).toBe('1:05')
    expect(dureeAppel(3725)).toBe('1:02:05')
    expect(dureeAppel(-3)).toBe('0:00')
  })
  it('explique la fin selon le point de vue', () => {
    expect(libelleFinAppel('manque', true)).toBe('Pas de réponse')
    expect(libelleFinAppel('manque', false)).toBe('Appel manqué')
    expect(libelleFinAppel('annule', false)).toBe('Appel manqué')
    expect(libelleFinAppel('termine', true)).toBe('Appel terminé')
    expect(libelleEtatAppel('sonne', true, false)).toBe('Appel en cours…')
    expect(libelleEtatAppel('en_cours', false, false)).toBe('Connexion…')
    expect(libelleEtatAppel('en_cours', false, true)).toBe('En communication')
  })
})
