import { describe, expect, it } from 'vitest'
import { versionAndroid } from '@/partage/lib/versionApp'
import fichier from '../../../public/version-android.json'

// Une faute de frappe dans ce fichier couperait l'annonce des mises à jour
describe('public/version-android.json', () => {
  it('contient une version lisible', () => expect(versionAndroid(fichier)).not.toBeNull())
})
