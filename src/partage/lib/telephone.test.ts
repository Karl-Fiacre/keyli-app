import { describe, expect, it } from 'vitest'
import { afficherMobileCI, lireIdentifiant, normaliserMobileCI } from '@/partage/lib/telephone'

describe('mobiles ivoiriens', () => {
  it('accepte les écritures courantes', () => {
    for (const v of ['0701020304', '07 01 02 03 04', '+225 07 01 02 03 04', '002250701020304', '225-07-01-02-03-04']) {
      expect(normaliserMobileCI(v)).toBe('+2250701020304')
    }
  })
  it('refuse fixes, étrangers et saisies incomplètes', () => {
    for (const v of ['', '2722334455', '+33 6 12 34 56 78', '070102030', '07010203045', 'abc0701020304']) {
      expect(normaliserMobileCI(v)).toBeNull()
    }
  })
  it('affiche le numéro par paires', () => {
    expect(afficherMobileCI('+2250701020304')).toBe('+225 07 01 02 03 04')
  })
  it('distingue email et numéro à la connexion', () => {
    expect(lireIdentifiant(' awa@example.com ')).toEqual({ email: 'awa@example.com' })
    expect(lireIdentifiant('05 01 02 03 04')).toEqual({ telephone: '+2250501020304' })
    expect(lireIdentifiant('awa@')).toBeNull()
    expect(lireIdentifiant('awa')).toBeNull()
  })
})
