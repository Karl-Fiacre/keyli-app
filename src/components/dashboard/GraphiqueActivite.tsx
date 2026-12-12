import { useId, useState } from 'react'
import { cn } from '@/lib/utils'

export interface SerieActivite {
  cle: string
  libelle: string
  couleur: string // valeur CSS issue d'un token, ex. 'hsl(var(--neon))'
  points: number[]
}

const LARGEUR = 600
const HAUTEUR = 200
const nombre = (n: number) => new Intl.NumberFormat('fr-FR').format(n)
const dateCourte = (jour: string) =>
  new Date(`${jour}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

// Graphique d'activité quotidienne (console d'administration) : une série
// à la fois (sélecteur), aire en dégradé, courbe lumineuse, lignes de repère
// et lecture au survol ou au clavier (flèches gauche/droite). SVG pur, sans
// librairie ; les valeurs exactes restent lisibles dans le résumé en texte.
export function GraphiqueActivite({ jours, series }: { jours: string[]; series: SerieActivite[] }) {
  const id = `activite-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const [choix, setChoix] = useState(series[0]?.cle)
  const [survol, setSurvol] = useState<number | null>(null)
  const serie = series.find((s) => s.cle === choix) ?? series[0]
  if (!serie || serie.points.length < 2) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Pas encore assez de données.</p>
  }

  const pts = serie.points
  const max = Math.max(1, ...pts)
  const total = pts.reduce((s, v) => s + v, 0)
  const pic = pts.indexOf(Math.max(...pts))
  const x = (i: number) => (i / (pts.length - 1)) * LARGEUR
  const y = (v: number) => 12 + (1 - v / max) * (HAUTEUR - 24)
  // Points de contrôle bornés à la zone tracée : le lissage ne passe jamais
  // sous zéro ni au-dessus du maximum, même autour d'un pic isolé
  const borne = (v: number) => Math.min(y(0), Math.max(y(max), v))
  // Courbe lissée (Catmull-Rom → Bézier)
  const ligne = pts
    .map((v, i) => {
      if (i === 0) return `M${x(0)},${y(v)}`
      const p0 = pts[Math.max(0, i - 2)]
      const p1 = pts[i - 1]
      const p3 = pts[Math.min(pts.length - 1, i + 1)]
      const c1x = x(i - 1) + (x(i) - x(Math.max(0, i - 2))) / 6
      const c1y = borne(y(p1) + (y(v) - y(p0)) / 6)
      const c2x = x(i) - (x(Math.min(pts.length - 1, i + 1)) - x(i - 1)) / 6
      const c2y = borne(y(v) - (y(p3) - y(p1)) / 6)
      return `C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${x(i).toFixed(1)},${y(v).toFixed(1)}`
    })
    .join(' ')
  const aire = `${ligne} L${LARGEUR},${HAUTEUR} L0,${HAUTEUR} Z`
  const actif = survol ?? pts.length - 1

  const lirePosition = (clientX: number, cible: SVGSVGElement) => {
    const r = cible.getBoundingClientRect()
    const i = Math.round(((clientX - r.left) / r.width) * (pts.length - 1))
    setSurvol(Math.min(pts.length - 1, Math.max(0, i)))
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div role="tablist" aria-label="Série affichée" className="flex gap-1 rounded-pill bg-secondary p-1">
          {series.map((s) => (
            <button
              key={s.cle}
              type="button"
              role="tab"
              aria-selected={s.cle === serie.cle}
              onClick={() => setChoix(s.cle)}
              className={cn(
                'rounded-pill px-3 py-1 text-xs font-semibold transition-colors duration-150',
                s.cle === serie.cle ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {s.libelle}
            </button>
          ))}
        </div>
        <div className="text-right" aria-live="polite">
          <p className="text-2xl font-bold tabular-nums" style={{ color: serie.couleur }}>
            {nombre(pts[actif])}
          </p>
          <p className="text-xs text-muted-foreground">
            {survol === null ? "aujourd'hui" : dateCourte(jours[actif])} · {nombre(total)} sur {pts.length} jours
          </p>
        </div>
      </div>

      <svg
        key={serie.cle}
        viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
        preserveAspectRatio="none"
        className="h-52 w-full cursor-crosshair overflow-visible outline-none focus-visible:ring-2 focus-visible:ring-ring"
        role="img"
        aria-label={`${serie.libelle} sur ${pts.length} jours : ${nombre(total)} au total, pic de ${nombre(pts[pic])} le ${dateCourte(jours[pic])}`}
        tabIndex={0}
        onMouseMove={(e) => lirePosition(e.clientX, e.currentTarget)}
        onMouseLeave={() => setSurvol(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setSurvol(Math.max(0, actif - 1))
          if (e.key === 'ArrowRight') setSurvol(Math.min(pts.length - 1, actif + 1))
          if (e.key === 'Escape') setSurvol(null)
        }}
        onBlur={() => setSurvol(null)}
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={serie.couleur} stopOpacity={0.35} />
            <stop offset="100%" stopColor={serie.couleur} stopOpacity={0} />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((t) => (
          <line
            key={t}
            x1="0"
            x2={LARGEUR}
            y1={HAUTEUR * t}
            y2={HAUTEUR * t}
            stroke="hsl(var(--foreground) / 0.08)"
            strokeDasharray="4 6"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={aire} fill={`url(#${id})`} className="kf-donut" />
        <path
          d={ligne}
          pathLength={1}
          fill="none"
          stroke={serie.couleur}
          strokeWidth={2.5}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          className="kf-trace"
          style={{ filter: `drop-shadow(0 0 6px ${serie.couleur})` }}
        />
        <line
          x1={x(actif)}
          x2={x(actif)}
          y1="0"
          y2={HAUTEUR}
          stroke={serie.couleur}
          strokeOpacity={0.5}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {/* Point actif hors du SVG étiré, pour rester rond */}
      <div className="relative -mt-52 h-52 pointer-events-none" aria-hidden>
        <span
          className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-pill border-2 border-background transition-[left,top] duration-150"
          style={{
            left: `${(x(actif) / LARGEUR) * 100}%`,
            top: `${(y(pts[actif]) / HAUTEUR) * 100}%`,
            background: serie.couleur,
            boxShadow: `0 0 12px ${serie.couleur}`,
          }}
        />
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-muted-foreground" aria-hidden>
        <span>{dateCourte(jours[0])}</span>
        <span>{dateCourte(jours[Math.floor(jours.length / 2)])}</span>
        <span>{dateCourte(jours[jours.length - 1])}</span>
      </div>
    </div>
  )
}
