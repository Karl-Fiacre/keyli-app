// Captures du site pour les publicités (docs/MODULES/videos.md).
// Deux formats : vertical 1080 × 1920 (écran de téléphone) et horizontal
// 1920 × 1080. Visiteur non connecté : aucune donnée personnelle à l'écran.
//
//   npm run build && npx vite preview --host 127.0.0.1 --port 5173
//   node video/scripts/captures.mjs [adresse] [filtre de nom] [vertical|horizontal]
//
// Le port 5173 est autorisé par la clé Google Maps (sinon, pas de carte).
// Adresse par défaut : http://localhost:5173 ; le site en ligne convient aussi.
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

const base = process.argv[2] ?? 'http://localhost:5173'
const filtre = process.argv[3] ?? ''
const formatVoulu = process.argv[4]
const sortie = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'captures')
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync)

const pause = (ms) => new Promise((r) => setTimeout(r, ms))
// Clic sur le premier bouton visible dont le texte commence ainsi
const clic = (texte) =>
  `[...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent.trim().startsWith(${JSON.stringify(texte)}))?.click()`
const montrer = (selecteur, marge = 80) =>
  `scrollTo({ top: (document.querySelector(${JSON.stringify(selecteur)})?.getBoundingClientRect().top ?? 0) + scrollY - ${marge}, behavior: 'instant' })`
// Téléphone : défiler jusqu'aux annonces, sous l'en-tête fixe
const annonces = `innerWidth < 1024 && ${montrer('main ul li', 76)}`
const villa = 'b8d2d049-4b5d-4678-bdc3-32c6bc7ec72d'
const hotel = '3b69005e-47fe-42eb-8e28-5f5bd5813b61'

// nom, page, action facultative avant la photo, formats (tous par défaut)
const ECRANS = [
  ['01-accueil', '/'],
  ['02-recherche', '/recherche', annonces],
  ['03-filtres', '/recherche', clic('Filtres') + ';' + montrer('.filtres-turquoise', 76), 'vertical'],
  ['04-sejours', '/recherche?sejour=1', annonces],
  ['05-carte', '/recherche', clic('Carte') + `;setTimeout(() => innerWidth < 1024 && ${montrer('main [role=group]', 76)}, 1500)`, null, 7000],
  ['06-villa', `/annonce/${villa}`],
  ['07-villa-distance', `/annonce/${villa}`, clic('À quelle distance') + ';window.__distance=1', null, 5000],
  ['08-hotel', `/annonce/${hotel}`],
  ['09-appartements', '/recherche?type=appartement', annonces],
  ['10-bureaux', '/recherche?type=bureau', annonces],
  ['11-commerces', '/recherche?type=magasin', annonces],
  ['12-terrains', '/recherche?type=terrain', annonces],
  ['13-partenaires', '/partenaires'],
].filter(([nom]) => nom.includes(filtre))
const FORMATS = {
  vertical: { width: 360, height: 640, deviceScaleFactor: 3, mobile: true },
  horizontal: { width: 1280, height: 720, deviceScaleFactor: 1.5, mobile: false },
}

const profil = mkdtempSync(join(tmpdir(), 'keyli-captures-'))
const navigateur = spawn(chrome, [
  '--headless=new',
  '--remote-debugging-port=9333',
  `--user-data-dir=${profil}`,
  '--hide-scrollbars',
  '--no-first-run',
  'about:blank',
])
try {
  let cible
  for (let i = 0; i < 40 && !cible; i++) {
    await pause(500)
    cible = await fetch('http://127.0.0.1:9333/json')
      .then((r) => r.json())
      .then((l) => l.find((p) => p.type === 'page'))
      .catch(() => undefined)
  }
  const ws = new WebSocket(cible.webSocketDebuggerUrl)
  await new Promise((r) => ws.once('open', r))
  let numero = 0
  const attente = new Map()
  ws.on('message', (m) => {
    const { id, result, error } = JSON.parse(m)
    attente.get(id)?.(error ? { erreur: error.message } : result)
    attente.delete(id)
  })
  const cdp = (method, params = {}) =>
    new Promise((r) => {
      attente.set(++numero, r)
      ws.send(JSON.stringify({ id: numero, method, params }))
    })
  const js = async (expression) =>
    (await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value

  // Bandeau de cookies déjà refusé ; position simulée à Cocody (Abidjan)
  await cdp('Page.enable')
  await cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('keyli.consentement-suivi', JSON.stringify({ choix: 'refuse', version: 1, le: new Date().toISOString() })); localStorage.setItem('keyli.guide', '1'); localStorage.removeItem('keyli_vue_catalogue')`,
  })
  await cdp('Browser.grantPermissions', { origin: new URL(base).origin, permissions: ['geolocation'] })
  await cdp('Emulation.setGeolocationOverride', { latitude: 5.345, longitude: -4.01, accuracy: 20 })

  for (const [format, ecran] of Object.entries(FORMATS)) {
    if (formatVoulu && format !== formatVoulu) continue
    mkdirSync(join(sortie, format), { recursive: true })
    await cdp('Emulation.setDeviceMetricsOverride', ecran)
    for (const [nom, page, action, seul, delai = 2500] of ECRANS) {
      if (seul && seul !== format) continue
      await cdp('Page.navigate', { url: base + page })
      // Contenu affiché, puis photos visibles chargées
      for (let i = 0; i < 30; i++) {
        await pause(400)
        if (
          await js(
            `!!document.querySelector('main h1') && !document.querySelector('main .animate-spin') && [...document.images].filter(i => i.getBoundingClientRect().top < innerHeight).every(i => i.complete)`,
          )
        )
          break
      }
      await pause(2000)
      if (action) {
        await js(action)
        await pause(delai)
        if (action.includes('__distance')) {
          await js(
            `[...document.querySelectorAll('main *')].find(e => !e.children.length && / km de vous|(en ligne droite)/.test(e.textContent))?.scrollIntoView({ block: 'center', behavior: 'instant' })`,
          )
          await pause(800)
        }
      }
      const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 94 })
      writeFileSync(join(sortie, format, `${nom}.jpg`), Buffer.from(data, 'base64'))
      const cassees = await js(`[...document.images].filter(i => i.complete && !i.naturalWidth).length`)
      console.log(format, nom, cassees ? `${cassees} image(s) manquante(s)` : 'ok')
    }
  }
  await cdp('Browser.close')
} finally {
  navigateur.kill()
  await pause(500)
  try {
    rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
  } catch {
    // Dossier temporaire encore tenu par le navigateur : sans conséquence
  }
}
