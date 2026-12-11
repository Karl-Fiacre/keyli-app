import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/utils'

// Panneau en verre dépoli de la console d'administration (thème
// .theme-console, src/index.css) : surtitre, titre, action facultative à
// droite. Apparition en cascade (`rang`, décalage de 60 ms).
export function PanneauConsole({
  surtitre,
  titre,
  action,
  rang = 0,
  className,
  children,
}: {
  surtitre?: string
  titre?: ReactNode
  action?: ReactNode
  rang?: number
  className?: string
  children: ReactNode
}) {
  return (
    <section
      className={cn('console-verre kf-cascade overflow-hidden rounded-2xl p-5', className)}
      style={{ '--kf-delai': `${rang * 60}ms` } as CSSProperties}
    >
      {(surtitre || titre || action) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {surtitre && (
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-turquoise">{surtitre}</p>
            )}
            {titre && <h2 className="mt-0.5 text-base font-semibold text-foreground">{titre}</h2>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}
