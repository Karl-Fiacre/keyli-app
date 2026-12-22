import { useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { CalendrierSejour } from '@/components/reservation/CalendrierSejour'
import { useFermerNuits, useFermetures, useRouvrirNuits } from '@/partage/hooks/useDisponibilite'
import { useTypesChambres } from '@/partage/hooks/useReservations'
import { messageErreur } from '@/partage/lib/erreurs'
import { formatJourCourt, nuitsEntre, pluriel } from '@/partage/lib/sejour'

const CHAMP = 'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm'

// Nuits fermées par l'hôte (client pris hors de Keyli, travaux…) : un
// logement entier, ou un nombre de chambres d'un type (Mes annonces)
export function FermeturesSejour({ propertyId, hotelier }: { propertyId: string; hotelier: boolean }) {
  const chambres = useTypesChambres(hotelier ? propertyId : undefined, true)
  const fermetures = useFermetures(propertyId)
  const fermer = useFermerNuits(propertyId)
  const rouvrir = useRouvrirNuits(propertyId)
  const [choix, setChoix] = useState<string | null>(null)
  const [nombre, setNombre] = useState(1)
  const [debut, setDebut] = useState<string | null>(null)
  const [fin, setFin] = useState<string | null>(null)

  const type = hotelier ? (chambres.data?.find((c) => c.id === choix) ?? chambres.data?.[0]) : undefined
  const valider = () => {
    if (!debut || !fin || (hotelier && !type)) return
    fermer.mutate(
      { chambreId: type?.id ?? null, debut, fin, chambres: hotelier ? nombre : 1 },
      {
        onSuccess: () => {
          setDebut(null)
          setFin(null)
        },
      },
    )
  }

  if (hotelier && chambres.data?.length === 0) {
    return <Alert>Ajoutez d'abord vos types de chambres : vous pourrez ensuite indiquer celles qui sont prises.</Alert>
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Indiquez les nuits déjà prises hors de Keyli : elles ne seront plus proposées à la réservation. Les réservations
        acceptées sur Keyli sont déjà comptées.
      </p>

      {hotelier && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-medium">
            <span>Type de chambre</span>
            <select
              className={CHAMP}
              value={type?.id ?? ''}
              onChange={(e) => {
                setChoix(e.target.value)
                setNombre(1)
              }}
            >
              {chambres.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium">
            <span>Chambres prises</span>
            <select className={CHAMP} value={nombre} onChange={(e) => setNombre(Number(e.target.value))}>
              {Array.from({ length: type?.quantite ?? 1 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n === type?.quantite ? `${n} (toutes)` : n}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <CalendrierSejour
        arrivee={debut}
        depart={fin}
        libelles={{ arrivee: 'Choisissez la première nuit prise', depart: 'Choisissez le jour où c’est de nouveau libre' }}
        onChange={(a, d) => {
          setDebut(a)
          setFin(d)
        }}
      />
      {fermer.isError && <Alert variant="erreur">{messageErreur(fermer.error)}</Alert>}
      <Button type="button" size="sm" disabled={!debut || !fin || fermer.isPending} onClick={valider}>
        {fermer.isPending
          ? 'Enregistrement…'
          : debut && fin
            ? `Fermer ${pluriel(nuitsEntre(debut, fin), 'nuit')}`
            : 'Fermer ces nuits'}
      </Button>

      {fermetures.isError && <Alert variant="erreur">{messageErreur(fermetures.error)}</Alert>}
      {rouvrir.isError && <Alert variant="erreur">{messageErreur(rouvrir.error)}</Alert>}
      {!!fermetures.data?.length && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Périodes fermées</p>
          <ul className="space-y-2">
            {fermetures.data.map((f) => (
              <li
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"
              >
                <span>
                  {f.types_chambres_keyli && (
                    <span className="font-semibold">
                      {f.nb_chambres} × {f.types_chambres_keyli.nom} ·{' '}
                    </span>
                  )}
                  {formatJourCourt(f.date_debut)} → {formatJourCourt(f.date_fin)} ·{' '}
                  {pluriel(nuitsEntre(f.date_debut, f.date_fin), 'nuit')}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={rouvrir.isPending}
                  onClick={() => rouvrir.mutate(f.id)}
                >
                  Rouvrir
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
