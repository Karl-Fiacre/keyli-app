// Images fixes de contrôle (une seule préparation du projet).
// Usage : node scripts/controle.mjs Id 30 120 … [Id2 45 …]
import { bundle } from '@remotion/bundler'
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer'
import path from 'node:path'

const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') })
const puppeteerInstance = await openBrowser('chrome')
let id
let composition
for (const a of process.argv.slice(2)) {
  if (!/^\d+$/.test(a)) {
    id = a
    composition = await selectComposition({ serveUrl, id, puppeteerInstance })
    continue
  }
  await renderStill({
    composition,
    serveUrl,
    puppeteerInstance,
    output: `out/controle/${id}-${a.padStart(4, '0')}.jpg`,
    frame: Number(a),
    scale: Number(process.env.ECHELLE ?? 0.5),
    imageFormat: 'jpeg',
  })
  console.log(id, a)
}
await puppeteerInstance.close({ silent: true })
