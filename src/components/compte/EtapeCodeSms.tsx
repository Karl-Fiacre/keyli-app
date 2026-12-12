import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { ChampFormulaire } from '@/components/ChampFormulaire'
import { useRenvoiCodeSms, useVerifierCodeSms } from '@/partage/hooks/useCompte'
import { messageErreur } from '@/partage/lib/erreurs'
import { afficherMobileCI } from '@/partage/lib/telephone'
import { schemaCodeSms, type DonneesCodeSms } from '@/partage/lib/validation'

const ATTENTE_S = 60 // Supabase : un SMS par minute au plus

// Dernière étape de l'inscription par numéro : code reçu par SMS
// (docs/MODULES/auth.md). Le texte ne dit pas si le numéro a déjà un compte.
export function EtapeCodeSms({
  telephone,
  motDePasse,
  onVerifie,
  onRetour,
}: {
  telephone: string
  motDePasse: string
  onVerifie: () => void
  onRetour: () => void
}) {
  const verification = useVerifierCodeSms()
  const renvoi = useRenvoiCodeSms()
  const [attente, setAttente] = useState(ATTENTE_S)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DonneesCodeSms>({ resolver: zodResolver(schemaCodeSms), defaultValues: { code: '' } })

  useEffect(() => {
    if (attente <= 0) return
    const t = setTimeout(() => setAttente((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [attente])

  return (
    <form
      onSubmit={handleSubmit((d) =>
        verification.mutate({ telephone, code: d.code, motDePasse }, { onSuccess: onVerifie }),
      )}
      noValidate
      className="space-y-5"
    >
      <p className="text-sm text-muted-foreground">
        Si le numéro <strong className="text-foreground">{afficherMobileCI(telephone)}</strong> n’a pas déjà un compte,
        un code à 6 chiffres vient d’y être envoyé par SMS.
      </p>
      <ChampFormulaire libelle="Code reçu par SMS" erreur={errors.code?.message}>
        {(a) => (
          <Input {...a} inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus {...register('code')} />
        )}
      </ChampFormulaire>
      {verification.isError && <Alert variant="erreur">{messageErreur(verification.error)}</Alert>}
      {renvoi.isError && <Alert variant="erreur">{messageErreur(renvoi.error)}</Alert>}
      {renvoi.isSuccess && <Alert variant="succes">Un nouveau code vient d’être envoyé.</Alert>}
      <Button type="submit" className="w-full" disabled={verification.isPending}>
        {verification.isPending ? 'Vérification…' : 'Valider mon numéro'}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={attente > 0 || renvoi.isPending}
        onClick={() => renvoi.mutate(telephone, { onSuccess: () => setAttente(ATTENTE_S) })}
      >
        {attente > 0 ? `Renvoyer le code (${attente} s)` : 'Renvoyer le code'}
      </Button>
      <Button type="button" variant="link" className="w-full" onClick={onRetour}>
        Modifier mon numéro
      </Button>
    </form>
  )
}
