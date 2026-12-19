import { describe, expect, it } from 'vitest'
import { schemaPersonnel } from '@/partage/lib/validation'

const fiche = {
  categorie: 'personnel',
  prenom: 'Awa',
  nom: 'Essai',
  telephone: '+225 07 00 00 00 00',
  email: '',
  fonction: 'Support',
  villes: [],
  dateEntree: '',
  note: '',
}
const champsEnErreur = (d: object) => schemaPersonnel.safeParse(d).error?.issues.map((i) => i.path[0]) ?? []

describe('fiche du personnel', () => {
  it('accepte une fiche sans email', () => {
    expect(champsEnErreur(fiche)).toEqual([])
  })
  it('exige un email pour un admin et une ville sur le terrain', () => {
    expect(champsEnErreur({ ...fiche, categorie: 'admin' })).toEqual(['email'])
    expect(champsEnErreur({ ...fiche, categorie: 'terrain' })).toEqual(['villes'])
    expect(champsEnErreur({ ...fiche, categorie: 'terrain', villes: ['Bouaké'] })).toEqual([])
  })
  it('refuse un numéro sans indicatif et un email invalide', () => {
    expect(champsEnErreur({ ...fiche, telephone: '0700000000' })).toEqual(['telephone'])
    expect(champsEnErreur({ ...fiche, email: 'awa@' })).toEqual(['email'])
  })
})
