import type { CSSProperties } from 'react'
import { useCountUp } from '@/hooks/useCountUp'
import { cn } from '@/lib/utils'

// Jauge circulaire d'un objectif (console d'administration) : l'arc montre
// la progression vers la cible (plafonnée à 100 %), turquoise tant qu'elle
// n'est pas atteinte, verte ensuite. Valeur centrale animée (useCountUp).
// Accessible : role="meter" avec la valeur et la cible en texte.
export function JaugeRadiale({
  libelle,
  valeur,
  cible,
  formater,
  libelleCible,
  detail,
  rang = 0,
}: {
  libelle: string
  valeur: number | null
  cible: number
  formater: (n: number) => string
  libelleCible: string // ex. « ≥ 70 % »
  detail?: string
  rang?: number
}) {
  const anime = useCountUp(valeur)
  const progression = valeur === null ? 0 : Math.min(100, Math.max(0, (valeur / cible) * 100))
  const atteinte = valeur !== null && valeur >= cible
  const couleur = atteinte ? 'hsl(var(--success))' : 'hsl(var(--neon))'

  return (
    <div
      className="flex items-center gap-5"
      role="meter"
      aria-label={libelle}
      aria-valuemin={0}
      aria-valuemax={cible}
      aria-valuenow={valeur ?? 0}
      aria-valuetext={valeur === null ? 'Aucune donnée' : `${formater(valeur)}, cible ${libelleCible}`}
    >
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
          {/* Graduations */}
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="hsl(var(--foreground) / 0.12)"
            strokeWidth="1"
            strokeDasharray="0.6 2.4"
          />
          <circle cx="50" cy="50" r="38" fill="none" stroke="hsl(var(--foreground) / 0.08)" strokeWidth="7" />
          <circle
            cx="50"
            cy="50"
            r="38"
            fill="none"
            stroke={couleur}
            strokeWidth="7"
            strokeLinecap="round"
            pathLength={100}
            className="kf-jauge"
            style={
              {
                '--kf-arc': 100 - progression,
                '--kf-delai': `${rang * 120}ms`,
                filter: `drop-shadow(0 0 6px ${couleur})`,
              } as CSSProperties
            }
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold tabular-nums tracking-tight">
            {anime === null ? '—' : formater(anime)}
          </span>
          <span className="text-[10px] font-semibold tabular-nums text-muted-foreground" title="Part de la cible atteinte">
            {Math.round(progression)} %
          </span>
        </div>
      </div>
      <div className="min-w-0 space-y-1.5">
        <p className="font-semibold">{libelle}</p>
        {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
        <p
          className={cn(
            'inline-block rounded-pill px-2.5 py-0.5 text-xs font-semibold',
            atteinte ? 'bg-success/15 text-success-texte' : 'bg-pending/15 text-pending-texte',
          )}
        >
          {atteinte ? 'Cible atteinte' : 'Cible'} : {libelleCible}
        </p>
      </div>
    </div>
  )
}
