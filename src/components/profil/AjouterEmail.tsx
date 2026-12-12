import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { ChampFormulaire } from '@/components/ChampFormulaire'
import { useAjoutEmail } from '@/partage/hooks/useCompte'
import { messageErreur } from '@/partage/lib/erreurs'
import { schemaEmail, type DonneesEmail } from '@/partage/lib/validation'

// Compte ouvert avec un numéro : adresse facultative, sauf pour payer un
// forfait (reçu Paystack). Elle n'est active qu'après le lien de confirmation.
export function AjouterEmail() {
  const ajout = useAjoutEmail()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DonneesEmail>({ resolver: zodResolver(schemaEmail), defaultValues: { email: '' } })

  return (
    <div id="emails" className="mt-8 border-t pt-6">
      <h2 className="font-semibold">Ajouter une adresse email</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Pour recevoir vos notifications par email. Elle est nécessaire pour payer un forfait.
      </p>
      {ajout.isSuccess ? (
        <Alert variant="succes" className="mt-4">
          Un lien de confirmation vient d’être envoyé à {ajout.variables}. Ouvrez-le pour activer cette adresse.
        </Alert>
      ) : (
        <form onSubmit={handleSubmit((d) => ajout.mutate(d.email))} noValidate className="mt-4 space-y-4">
          <ChampFormulaire libelle="Adresse email" erreur={errors.email?.message}>
            {(a) => <Input {...a} type="email" autoComplete="email" {...register('email')} />}
          </ChampFormulaire>
          {ajout.isError && <Alert variant="erreur">{messageErreur(ajout.error)}</Alert>}
          <Button type="submit" variant="outline" disabled={ajout.isPending}>
            {ajout.isPending ? 'Envoi…' : 'Recevoir le lien de confirmation'}
          </Button>
        </form>
      )}
    </div>
  )
}
