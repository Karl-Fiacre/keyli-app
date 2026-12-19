import { useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { useJournalEquipe } from '@/partage/hooks/useEquipe'
import { libelleAction } from '@/partage/lib/accesConsole'
import { messageErreur } from '@/partage/lib/erreurs'

const quand = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Abidjan' })

// Journal des actions de l'équipe, réservé au super_admin : qui a validé,
// rejeté, répondu, suspendu ou changé un accès. Non modifiable (base).
export default function AdminJournal() {
  const journal = useJournalEquipe()
  const [recherche, setRecherche] = useState('')
  const q = recherche.trim().toLowerCase()
  const lignes = (journal.data ?? []).filter(
    (l) => !q || `${l.auteur} ${libelleAction(l.action)}`.toLowerCase().includes(q),
  )

  return (
    <div className="space-y-4">
      <label className="block max-w-sm space-y-1 text-sm">
        <span className="font-medium">Filtrer par personne ou par action</span>
        <Input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
      </label>
      {journal.isPending && <p className="text-muted-foreground">Chargement…</p>}
      {journal.isError && <Alert variant="erreur">{messageErreur(journal.error)}</Alert>}
      {journal.isSuccess && lignes.length === 0 && (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Aucune action à afficher.
        </p>
      )}
      <ul className="divide-y rounded-lg border bg-card empty:hidden">
        {lignes.map((l) => {
          const d = (l.details ?? {}) as Record<string, unknown>
          const precision = [d.motif, d.notes, d.note].find((v): v is string => typeof v === 'string' && !!v)
          return (
            <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
              <span className="min-w-0">
                <span className="font-semibold">{l.auteur}</span> · {libelleAction(l.action)}
                {precision && <span className="block break-words text-xs text-muted-foreground">{precision}</span>}
              </span>
              <time dateTime={l.fait_le} className="text-xs tabular-nums text-muted-foreground">
                {quand(l.fait_le)}
              </time>
            </li>
          )
        })}
      </ul>
      {journal.isSuccess && <p className="text-xs text-muted-foreground">Les 200 dernières actions.</p>}
    </div>
  )
}
