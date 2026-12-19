import { describe, expect, it } from 'vitest'
import {
  estReportee,
  noterReport,
  versionAndroid,
  versionAppStore,
  versionPlusRecente,
} from '@/partage/lib/versionApp'

describe("mises à jour de l'application", () => {
  it('compare les versions nombre par nombre', () => {
    expect(versionPlusRecente('1.2.0', '1.1.0')).toBe(true)
    expect(versionPlusRecente('1.10.0', '1.9.3')).toBe(true)
    expect(versionPlusRecente('1.2', '1.2.0')).toBe(false)
    // Compilation de test en avance sur la version publiée
    expect(versionPlusRecente('1.1.0', '1.2.0')).toBe(false)
    expect(versionPlusRecente('bientôt', '1.0.0')).toBe(false)
  })
  it('lit les deux sources et ignore une réponse inattendue', () => {
    expect(versionAppStore({ resultCount: 1, results: [{ version: '1.1.0' }] })).toBe('1.1.0')
    expect(versionAppStore({ resultCount: 0, results: [] })).toBeNull()
    expect(versionAndroid({ version: '1.2.0' })).toBe('1.2.0')
    expect(versionAndroid({ version: 12 })).toBeNull()
    expect(versionAndroid(null)).toBeNull()
  })
  it('« Plus tard » vaut un jour, pour cette version seulement', () => {
    const note = noterReport('1.2.0', 1_000)
    expect(estReportee(note, '1.2.0', 2_000)).toBe(true)
    expect(estReportee(note, '1.3.0', 2_000)).toBe(false)
    expect(estReportee(note, '1.2.0', 1_000 + 25 * 60 * 60_000)).toBe(false)
    expect(estReportee(null, '1.2.0', 2_000)).toBe(false)
  })
})
