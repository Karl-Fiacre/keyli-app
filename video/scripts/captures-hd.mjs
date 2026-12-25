// Captures en très haute définition pour la grande publicité
// (docs/MODULES/videos.md). PNG sans perte : ordinateur 3840 × 2400,
// téléphone 1560 × 3376. Visiteur non connecté : aucune donnée personnelle.
//
//   node video/scripts/captures-hd.mjs [adresse] [filtre de nom]
//
// Adresse par défaut : le site en ligne. Les photos des annonces sont
// demandées en grande taille avant la prise de vue, sinon elles seraient
// floues une fois agrandies dans la vidéo.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

const base = process.argv[2] || 'https://keyli-2gc.pages.dev'
const filtre = process.argv[3] ?? ''
const sortie = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'captures', 'hd')
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync)
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

const clic = (texte) =>
  `[...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent.trim().startsWith(${JSON.stringify(texte)}))?.click()`
const montrer = (selecteur, marge) =>
  `scrollTo({ top: document.querySelector(${JSON.stringify(selecteur)}).getBoundingClientRect().top + scrollY - ${marge}, behavior: 'instant' })`
const texteVisible = (motif, marge) =>
  `{ const e = [...document.querySelectorAll('main *')].find(e => !e.children.length && ${motif}.test(e.textContent)); if (e) scrollTo({ top: e.getBoundingClientRect().top + scrollY - ${marge}, behavior: 'instant' }) }`
// Calendrier du séjour : mois suivant, puis un jour encore libre
const suite = `document.querySelector('main button[aria-label*="suivant" i]:not([aria-label*="hoto"])')?.click()`
const jour = (n) => `[...document.querySelectorAll('main button:not([disabled])')].find(b => b.offsetParent && b.textContent.trim() === '${n}')?.click()`
// Repère de la carte (éléments Google Maps, cliqués à leur centre)
const repere = (texte) =>
  `{ const e = [...document.querySelectorAll('main *')].filter(e => e.textContent.trim() === ${JSON.stringify(texte)}).at(-1); e?.closest('gmp-advanced-marker')?.click(); e?.click() }`
const masquer = `document.querySelectorAll('main li').forEach(e => { if (/Nguessan/i.test(e.textContent)) e.style.display = 'none' })`
// Dernier bouton « Suivant » de la page : les autres sont ceux de la pagination
const suivantGuide = `[...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Suivant').at(-1)?.click()`
const guide = (pas) => [clic('Guide du site'), clic('Je cherche'), ...Array(pas).fill(`${masquer}; ${suivantGuide}`)]
const villa = '/annonce/b8d2d049-4b5d-4678-bdc3-32c6bc7ec72d'
const hotel = '/annonce/3b69005e-47fe-42eb-8e28-5f5bd5813b61'

const BUREAU = { width: 1440, height: 900, deviceScaleFactor: 8 / 3, mobile: false }
// Longue page d'annonces : le mur du plan « tous les biens »
const MUR = { width: 1440, height: 2700, deviceScaleFactor: 2, mobile: false }
const TELEPHONE = { width: 390, height: 844, deviceScaleFactor: 4, mobile: true }

// nom, écran, page, actions successives
const ECRANS = [
  ['bureau-accueil', BUREAU, '/'],
  ['bureau-recherche', BUREAU, '/recherche'],
  ['bureau-carte', BUREAU, '/recherche', [clic('Carte'), montrer('main [role=group]', 84)], 7000],
  ['bureau-villa', BUREAU, villa],
  ['mur', MUR, '/recherche'],
  ['bureau-carte-abidjan', BUREAU, '/recherche', [clic('Carte'), montrer('main [role=group]', 84), repere('19 annonces'), repere('12 annonces')], 7000],
  ['bureau-hotel', BUREAU, hotel],
  ['bureau-hotel-dates', BUREAU, hotel, [suite, jour(15), jour(19)]],
  ['tel-accueil', TELEPHONE, '/'],
  ['tel-recherche', TELEPHONE, '/recherche', [montrer('main ul li', 76)]],
  ['tel-carte', TELEPHONE, '/recherche', [clic('Carte'), montrer('main [role=group]', 76)], 7000],
  ['tel-autour', TELEPHONE, '/recherche', [clic('Autour de moi'), montrer('[aria-label="Rechercher autour de moi"]', 84)], 5000],
  ['tel-villa', TELEPHONE, villa],
  ['tel-distance', TELEPHONE, villa, [clic('À quelle distance'), texteVisible('/ km de vous|en ligne droite/', 420)], 5000],
  ['tel-hotel', TELEPHONE, hotel],
  ['tel-chambres', TELEPHONE, hotel, [suite, jour(15), jour(19), texteVisible('/^Type de chambre/', 90)]],
  // Guide de visite, ouvert depuis le pied de page (vidéo « La recherche »)
  ['guide-bureau-2', BUREAU, '/', guide(1), 3200],
  ['guide-tel-1', TELEPHONE, '/', guide(0), 3200],
  ['guide-tel-4', TELEPHONE, '/', guide(3), 3200],
].filter(([nom]) => nom.includes(filtre))

const profil = mkdtempSync(join(tmpdir(), 'keyli-hd-'))
const navigateur = spawn(chrome, [
  '--headless=new',
  '--remote-debugging-port=9334',
  `--user-data-dir=${profil}`,
  '--hide-scrollbars',
  '--no-first-run',
  'about:blank',
])
try {
  let cible
  for (let i = 0; i < 60 && !cible; i++) {
    await pause(500)
    cible = await fetch('http://127.0.0.1:9334/json')
      .then((r) => r.json())
      .then((l) => l.find((p) => p.type === 'page'))
      .catch(() => undefined)
  }
  const ws = new WebSocket(cible.webSocketDebuggerUrl, { maxPayload: 256 * 1024 * 1024 })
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

  await cdp('Page.enable')
  await cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('keyli.consentement-suivi', JSON.stringify({ choix: 'refuse', version: 1, le: new Date().toISOString() })); localStorage.setItem('keyli.guide', '1'); localStorage.removeItem('keyli_vue_catalogue')`,
  })
  await cdp('Browser.grantPermissions', { origin: new URL(base).origin, permissions: ['geolocation'] })
  await cdp('Emulation.setGeolocationOverride', { latitude: 5.345, longitude: -4.01, accuracy: 20 })
  mkdirSync(sortie, { recursive: true })

  for (const [nom, ecran, page, actions = [], delai = 1200] of ECRANS) {
    await cdp('Emulation.setDeviceMetricsOverride', ecran)
    await cdp('Page.navigate', { url: base + page })
    for (let i = 0; i < 50; i++) {
      await pause(400)
      if (await js(`!!document.querySelector('main h1') && !document.querySelector('main .kf-squelette, main .animate-spin')`)) break
    }
    await pause(2500)
    // La publicité ne montre que les annonces d'exemple, jamais un vrai bien
    // En-tête opaque : sinon le contenu défilé dessous y laisse une ombre
    await js(`document.head.insertAdjacentHTML('beforeend', '<style>header, header * { backdrop-filter: none !important } header { background: #fff !important }</style>')`)
    await js(masquer)
    for (const action of actions) {
      await js(action)
      await pause(delai)
    }
    // Photos visibles en grande taille, puis décodées
    const photos = await js(`(async () => {
      const vues = [...document.images].filter(i => { const r = i.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth })
      await Promise.all(vues.filter(i => i.src.includes('images.pexels.com')).map(async i => {
        const u = new URL(i.src); const l = Math.min(2400, Math.ceil(i.getBoundingClientRect().width * devicePixelRatio))
        u.searchParams.set('w', l); u.searchParams.delete('h'); u.searchParams.delete('fit'); u.searchParams.set('dpr', '1')
        i.removeAttribute('srcset'); i.src = u.href
        await Promise.race([i.decode().catch(() => {}), new Promise(r => setTimeout(r, 15000))])
      }))
      return vues.map(i => (i.naturalWidth / (i.getBoundingClientRect().width * devicePixelRatio)).toFixed(2)).join(' ')
    })()`)
    await pause(700)
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(sortie, `${nom}.png`), Buffer.from(data, 'base64'))
    console.log(nom, 'ok — finesse des images :', photos)
  }
  await cdp('Browser.close')
} finally {
  navigateur.kill()
  await pause(800)
  try {
    rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
  } catch {
    // Dossier temporaire encore tenu par le navigateur : sans conséquence
  }
}
