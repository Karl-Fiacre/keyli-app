// Rendu d'une longue vidéo par morceaux de 250 images : relancé après une
// coupure, il reprend au premier morceau manquant. Le son est posé à la fin.
//   node scripts/rendre-morceaux.mjs <Id> <sortie.mp4> <musique.wav> [voix.wav]
// Le son est cherché dans public/. Avec une voix, la musique passe à 35 %.
// Après une modification du montage, vider out/morceaux/ avant de relancer.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { freemem } from 'node:os'
import path from 'node:path'

const [id, sortie, musique, voix] = process.argv.slice(2)
const PAS = 250
const dossier = path.join('out', 'morceaux')
const ffmpeg = 'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe'
mkdirSync(dossier, { recursive: true })
// Dossier de travail propre au projet : dans le dossier temporaire de
// Windows, des fichiers ont disparu en plein rendu (2026-12-25)
const travail = path.resolve('out', 'travail')
mkdirSync(travail, { recursive: true })
process.env.TEMP = process.env.TMP = travail
const { bundle } = await import('@remotion/bundler')
const { renderMedia, selectComposition } = await import('@remotion/renderer')

const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), outDir: path.join(travail, 'paquet') })
const composition = await selectComposition({ serveUrl, id })
const fin = composition.durationInFrames
const debut = Date.now()
const morceaux = []
for (let a = 0; a < fin; a += PAS) {
  const nom = `${id}-${String(a).padStart(4, '0')}`
  const fichier = path.join(dossier, `${nom}.mp4`)
  morceaux.push(`${nom}.mp4`)
  if (existsSync(fichier)) continue
  const provisoire = path.join(dossier, `${nom}.part.mp4`)
  await renderMedia({
    serveUrl,
    composition,
    codec: 'h264',
    crf: 16,
    imageFormat: 'jpeg',
    jpegQuality: 97,
    pixelFormat: 'yuv420p',
    colorSpace: 'bt709',
    muted: true,
    concurrency: freemem() > 1.8e9 ? 2 : 1, // machine à 8 Go de mémoire
    frameRange: [a, Math.min(a + PAS, fin) - 1],
    timeoutInMilliseconds: 90000,
    outputLocation: provisoire,
  })
  renameSync(provisoire, fichier)
  console.log(nom, `${Math.round((Date.now() - debut) / 1000)} s`)
}

const liste = path.join(dossier, `${id}.txt`)
writeFileSync(liste, morceaux.map((m) => `file '${m}'`).join('\n'))
const son = voix
  ? ['-i', `public/${musique}`, '-i', `public/${voix}`, '-filter_complex', '[1:a]volume=0.35[m];[m][2:a]amix=inputs=2:duration=first:normalize=0[s]', '-map', '0:v', '-map', '[s]']
  : ['-i', `public/${musique}`, '-map', '0:v', '-map', '1:a']
execFileSync(
  ffmpeg,
  ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', liste, ...son, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', path.join('out', sortie)],
  { stdio: 'inherit' },
)
console.log('terminé →', path.join('out', sortie))
process.exit(0)
