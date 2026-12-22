import { useState } from 'react'
import { CalendarCheck, CalendarX, CircleCheck } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useChangerDisponibilite } from '@/partage/hooks/useDisponibilite'
import { actionsDisponibilite, type ActionDisponibilite, type AnnonceSuivie } from '@/partage/lib/disponibilite'
import { messageErreur } from '@/partage/lib/erreurs'

const ICONES = { disponible: CalendarCheck, indisponible: CalendarX, vendu: CircleCheck }

// Retirer un bien du catalogue, l'y remettre ou le marquer vendu (Mes annonces)
export function ActionsDisponibilite({ annonce }: { annonce: AnnonceSuivie & { id: string } }) {
  const changer = useChangerDisponibilite()
  const [aConfirmer, setAConfirmer] = useState<ActionDisponibilite | null>(null)
  // Remise en vente au-delà du forfait : la base demande un accord (KY003)
  const depassement = (changer.error as { code?: string } | null)?.code === 'KY003'

  const appliquer = (a: ActionDisponibilite, accepteDepassement = false) =>
    changer.mutate({ id: annonce.id, vers: a.vers, accepteDepassement }, { onSuccess: () => setAConfirmer(null) })

  return (
    <div className="space-y-3">
      {annonce.disponibilite === 'indisponible' && !annonce.archived_at && (
        <p className="text-sm text-muted-foreground">
          Ce bien n'apparaît plus dans les recherches. Il compte toujours dans votre forfait.
        </p>
      )}
      {aConfirmer ? (
        <div className="space-y-2 rounded-lg border bg-secondary/50 p-3">
          <p className="text-sm">{aConfirmer.confirmation}</p>
          {changer.isError && <Alert variant="erreur">{messageErreur(changer.error)}</Alert>}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={changer.isPending}
              onClick={() => appliquer(aConfirmer, depassement)}
            >
              {depassement ? 'Accepter le dépassement' : aConfirmer.libelle}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={changer.isPending}
              onClick={() => {
                changer.reset()
                setAConfirmer(null)
              }}
            >
              Annuler
            </Button>
          </div>
        </div>
      ) : (
        <>
          {changer.isError && <Alert variant="erreur">{messageErreur(changer.error)}</Alert>}
          <div className="flex flex-wrap gap-2">
            {actionsDisponibilite(annonce).map((a) => {
              const Icone = ICONES[a.vers]
              return (
                <Button
                  key={a.vers}
                  type="button"
                  size="sm"
                  variant={a.vers === 'disponible' ? 'default' : 'outline'}
                  disabled={changer.isPending}
                  onClick={() => (a.confirmation ? setAConfirmer(a) : appliquer(a))}
                >
                  <Icone className="mr-2 h-4 w-4" aria-hidden />
                  {a.libelle}
                </Button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
