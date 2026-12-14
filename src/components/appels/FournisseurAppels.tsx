import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Mic, MicOff, Phone, PhoneOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import {
  useAppel,
  useAppelEntrant,
  useDecrocher,
  useLancerAppel,
  useRaccrocher,
  useRefuserAppel,
} from '@/partage/hooks/useAppels'
import { appelOuvert, dureeAppel, libelleEtatAppel, type AccesAppel } from '@/partage/lib/appels'
import { messageErreur } from '@/partage/lib/erreurs'
import { rejoindreAppel, type SessionAudio } from '@/lib/audioAgora'
import { Contexte, type ContexteAppels } from '@/components/appels/contexteAppels'

// Appels audio sur le web (docs/MODULES/appels.md) : un seul appel à la
// fois, monté au-dessus des pages pour qu'un changement de page ne coupe
// pas la conversation. Les pages lancent un appel par useAppelsWeb().appeler
// (contexteAppels.ts).

interface AppelEnCours {
  acces: AccesAppel
  nom: string
  jeSuisAppelant: boolean
}

export function FournisseurAppels({ children }: { children: ReactNode }) {
  const [enCours, setEnCours] = useState<AppelEnCours | null>(null)
  const lancer = useLancerAppel()
  const decrocher = useDecrocher()
  const refuser = useRefuserAppel()
  const entrant = useAppelEntrant()

  const appeler = useCallback<ContexteAppels['appeler']>(
    ({ interlocuteur, propertyId, nom }) => {
      if (enCours || lancer.isPending) return
      lancer.mutate(
        { interlocuteur, propertyId },
        { onSuccess: (acces) => setEnCours({ acces, nom, jeSuisAppelant: true }) },
      )
    },
    [enCours, lancer],
  )

  const valeur = useMemo<ContexteAppels>(
    () => ({
      appeler,
      lancement: { enCours: lancer.isPending, erreur: lancer.isError ? messageErreur(lancer.error) : null },
      occupe: !!enCours,
    }),
    [appeler, lancer.isPending, lancer.isError, lancer.error, enCours],
  )

  return (
    <Contexte.Provider value={valeur}>
      {children}
      {enCours ? (
        <EcranAppel {...enCours} onFerme={() => setEnCours(null)} />
      ) : entrant ? (
        <Sonnerie
          nom={entrant.nom}
          erreur={decrocher.isError ? messageErreur(decrocher.error) : null}
          enCours={decrocher.isPending || refuser.isPending}
          onDecrocher={() =>
            decrocher.mutate(entrant.appel.id, {
              onSuccess: (acces) => setEnCours({ acces, nom: entrant.nom, jeSuisAppelant: false }),
            })
          }
          onRefuser={() => refuser.mutate(entrant.appel.id)}
        />
      ) : null}
    </Contexte.Provider>
  )
}

// Carte d'appel entrant, en bas de l'écran, au-dessus de tout
function Sonnerie({
  nom,
  erreur,
  enCours,
  onDecrocher,
  onRefuser,
}: {
  nom: string
  erreur: string | null
  enCours: boolean
  onDecrocher: () => void
  onRefuser: () => void
}) {
  return (
    <div
      role="alertdialog"
      aria-label={`Appel de ${nom}`}
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-sm rounded-xl border bg-card p-4 shadow-lift sm:right-4 sm:left-auto"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Appel Keyli</p>
      <p className="mt-1 truncate text-lg font-semibold">{nom}</p>
      <p className="text-sm text-muted-foreground">vous appelle</p>
      {erreur && (
        <Alert variant="erreur" className="mt-3">
          {erreur}
        </Alert>
      )}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button type="button" variant="destructive" disabled={enCours} onClick={onRefuser}>
          <PhoneOff className="h-4 w-4" aria-hidden />
          Refuser
        </Button>
        <Button type="button" variant="turquoise" disabled={enCours} onClick={onDecrocher} autoFocus>
          <Phone className="h-4 w-4" aria-hidden />
          Répondre
        </Button>
      </div>
    </div>
  )
}

// Écran d'un appel lancé ou décroché : état, durée, micro, raccrocher
function EcranAppel({ acces, nom, jeSuisAppelant, onFerme }: AppelEnCours & { onFerme: () => void }) {
  const id = acces.appel.id
  const suivi = useAppel(id)
  const raccrocher = useRaccrocher()
  const statut = suivi.data?.statut ?? acces.appel.statut
  const decroche = suivi.data?.decroche_at ?? acces.appel.decroche_at
  const [connecte, setConnecte] = useState(false)
  const [coupe, setCoupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [maintenant, setMaintenant] = useState(() => Date.now())
  const session = useRef<SessionAudio | null>(null)
  const { mutate: terminer } = raccrocher

  // Micro et haut-parleur branchés dès l'ouverture ; libérés en sortant
  useEffect(() => {
    let ferme = false
    rejoindreAppel(acces, {
      onAutreConnecte: () => setConnecte(true),
      // L'autre a quitté sans raccrocher (onglet fermé, réseau) : on clôt
      onAutreParti: () => terminer(id),
    })
      .then((s) => {
        if (ferme) void s.quitter()
        else session.current = s
      })
      .catch((e: Error) => {
        setErreur(e.message)
        terminer(id)
      })
    return () => {
      ferme = true
      void session.current?.quitter()
      session.current = null
    }
  }, [acces, id, terminer])

  // Fermeture de l'onglet pendant l'appel : l'autre en est averti
  useEffect(() => {
    const avantFermeture = () => terminer(id)
    window.addEventListener('pagehide', avantFermeture)
    return () => window.removeEventListener('pagehide', avantFermeture)
  }, [id, terminer])

  // Durée affichée, puis fermeture 2 s après la fin
  const fini = !appelOuvert(statut)
  useEffect(() => {
    if (fini) {
      void session.current?.quitter()
      session.current = null
      // Une erreur reste affichée jusqu'à « Fermer » : elle doit pouvoir être lue
      if (erreur) return
      const t = setTimeout(onFerme, 2_000)
      return () => clearTimeout(t)
    }
    const t = setInterval(() => setMaintenant(Date.now()), 1_000)
    return () => clearInterval(t)
  }, [fini, onFerme, erreur])

  const duree = statut === 'en_cours' && decroche ? dureeAppel((maintenant - new Date(decroche).getTime()) / 1000) : null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-primary/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={`Appel avec ${nom}`}>
      <div className="w-full max-w-sm rounded-xl bg-card p-6 text-center shadow-lift">
        <p className="truncate text-xl font-semibold">{nom}</p>
        <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
          {libelleEtatAppel(statut, jeSuisAppelant, connecte)}
          {duree && ` · ${duree}`}
        </p>
        {erreur && (
          <Alert variant="erreur" className="mt-4 text-left">
            {erreur}
          </Alert>
        )}
        {raccrocher.isError && (
          <Alert variant="erreur" className="mt-4 text-left">
            {messageErreur(raccrocher.error)}
          </Alert>
        )}
        {fini && erreur ? (
          <Button type="button" variant="outline" className="mt-6" onClick={onFerme} autoFocus>
            Fermer
          </Button>
        ) : (
        <div className="mt-6 flex justify-center gap-4">
          <Button
            type="button"
            variant="outline"
            className="h-14 w-14 rounded-full p-0"
            disabled={fini}
            aria-pressed={coupe}
            aria-label={coupe ? 'Réactiver le micro' : 'Couper le micro'}
            onClick={() => {
              const c = !coupe
              setCoupe(c)
              void session.current?.couperMicro(c)
            }}
          >
            {coupe ? <MicOff className="h-6 w-6" aria-hidden /> : <Mic className="h-6 w-6" aria-hidden />}
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="h-14 w-14 rounded-full p-0"
            disabled={fini || raccrocher.isPending}
            aria-label="Raccrocher"
            onClick={() => terminer(id)}
          >
            <PhoneOff className="h-6 w-6" aria-hidden />
          </Button>
        </div>
        )}
      </div>
    </div>
  )
}
