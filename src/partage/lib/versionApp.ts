// Mises à jour de l'application mobile : comparaison des versions et lecture
// des deux sources (App Store d'Apple, fichier version-android.json du site).

const FORME = /^\d{1,4}(\.\d{1,4}){0,3}$/

// Numéro à numéro : 1.10.0 est plus récente que 1.9.0
export function versionPlusRecente(proposee: string, installee: string): boolean {
  if (!FORME.test(proposee) || !FORME.test(installee)) return false
  const a = proposee.split('.').map(Number)
  const b = installee.split('.').map(Number)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const ecart = (a[i] ?? 0) - (b[i] ?? 0)
    if (ecart !== 0) return ecart > 0
  }
  return false
}

const versionDe = (objet: unknown): string | null => {
  const v = (objet as { version?: unknown } | null | undefined)?.version
  return typeof v === 'string' && FORME.test(v) ? v : null
}

// Réponse d'Apple : { results: [{ version: "1.1.0", … }] }
export const versionAppStore = (reponse: unknown) =>
  versionDe((reponse as { results?: unknown[] } | null | undefined)?.results?.[0])

// Fichier du site : { "version": "1.1.0" }
export const versionAndroid = versionDe

// « Plus tard » : la même version n'est pas reproposée avant un jour
const REPORT_MS = 24 * 60 * 60_000

export const noterReport = (version: string, maintenant: number) => `${version}|${maintenant}`

export function estReportee(note: string | null, version: string, maintenant: number): boolean {
  const [v, quand] = (note ?? '').split('|')
  const ecoule = maintenant - Number(quand)
  return v === version && ecoule >= 0 && ecoule < REPORT_MS
}
