import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { ChampFormulaire } from '@/components/ChampFormulaire'
import { IndicateurRobustesse } from '@/components/IndicateurRobustesse'
import { useVerifierCodeSms } from '@/partage/hooks/useCompte'
import { messageErreur } from '@/partage/lib/erreurs'
import { afficherMobileCI } from '@/partage/lib/telephone'
import { schemaReinitialisationSms, type DonneesReinitialisationSms } from '@/partage/lib/validation'

// Mot de passe oublié d'un compte ouvert avec un numéro : code reçu par SMS
// et nouveau mot de passe. Même texte que le numéro soit connu ou non.
export function ReinitialisationSms({ telephone, onTermine }: { telephone: string; onTermine: () => void }) {
  const verification = useVerifierCodeSms()
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<DonneesReinitialisationSms>({
    resolver: zodResolver(schemaReinitialisationSms),
    defaultValues: { code: '', motDePasse: '', confirmation: '' },
  })

  return (
    <form
      onSubmit={handleSubmit((d) =>
        verification.mutate({ telephone, code: d.code, motDePasse: d.motDePasse }, { onSuccess: onTermine }),
      )}
      noValidate
      className="space-y-5"
    >
      <Alert variant="succes">
        Si un compte existe avec le {afficherMobileCI(telephone)}, un code vient d’y être envoyé par SMS.
      </Alert>
      <ChampFormulaire libelle="Code reçu par SMS" erreur={errors.code?.message}>
        {(a) => (
          <Input {...a} inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus {...register('code')} />
        )}
      </ChampFormulaire>
      <ChampFormulaire
        libelle="Nouveau mot de passe"
        erreur={errors.motDePasse?.message}
        aide={<IndicateurRobustesse motDePasse={watch('motDePasse')} />}
      >
        {(a) => <Input {...a} type="password" autoComplete="new-password" {...register('motDePasse')} />}
      </ChampFormulaire>
      <ChampFormulaire libelle="Confirmer le mot de passe" erreur={errors.confirmation?.message}>
        {(a) => <Input {...a} type="password" autoComplete="new-password" {...register('confirmation')} />}
      </ChampFormulaire>
      {verification.isError && <Alert variant="erreur">{messageErreur(verification.error)}</Alert>}
      <Button type="submit" className="w-full" disabled={verification.isPending}>
        {verification.isPending ? 'Enregistrement…' : 'Changer mon mot de passe'}
      </Button>
    </form>
  )
}
