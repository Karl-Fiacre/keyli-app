import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChampFormulaire } from '@/components/ChampFormulaire'
import { ReinitialisationSms } from '@/components/compte/ReinitialisationSms'
import { useDemandeCodeSms, useDemandeReinitialisation } from '@/partage/hooks/useCompte'
import { messageErreur } from '@/partage/lib/erreurs'
import { lireIdentifiant } from '@/partage/lib/telephone'
import { schemaIdentifiant, type DonneesIdentifiant } from '@/partage/lib/validation'
import { useTitrePage } from '@/hooks/useTitrePage'

export default function MotDePasseOublie() {
  useTitrePage('Mot de passe oublié')
  const demande = useDemandeReinitialisation()
  const demandeSms = useDemandeCodeSms()
  const naviguer = useNavigate()
  const [telephone, setTelephone] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DonneesIdentifiant>({ resolver: zodResolver(schemaIdentifiant), defaultValues: { identifiant: '' } })

  const envoyer = handleSubmit((d) => {
    const qui = lireIdentifiant(d.identifiant)
    if (!qui) return
    demande.reset()
    demandeSms.reset()
    if ('email' in qui) demande.mutate(qui.email)
    else demandeSms.mutate(qui.telephone, { onSuccess: () => setTelephone(qui.telephone) })
  })
  const erreur = demande.error ?? demandeSms.error
  const enCours = demande.isPending || demandeSms.isPending

  return (
    <section className="container flex justify-center py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Mot de passe oublié</CardTitle>
          <CardDescription>
            Recevez un lien par email, ou un code par SMS, pour choisir un nouveau mot de passe.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {telephone ? (
            <ReinitialisationSms
              telephone={telephone}
              onTermine={() => naviguer('/tableau-de-bord', { replace: true })}
            />
          ) : demande.isSuccess ? (
            // Même réponse que l'adresse existe ou non : ne révèle pas les comptes
            <Alert variant="succes">
              Si un compte existe avec cette adresse, un lien de réinitialisation vient d'y être envoyé.
            </Alert>
          ) : (
            <form onSubmit={envoyer} noValidate className="space-y-5">
              <ChampFormulaire libelle="Email ou numéro mobile" erreur={errors.identifiant?.message}>
                {(a) => <Input {...a} autoComplete="username" autoCapitalize="none" {...register('identifiant')} />}
              </ChampFormulaire>
              {erreur && <Alert variant="erreur">{messageErreur(erreur)}</Alert>}
              <Button type="submit" className="w-full" disabled={enCours}>
                {enCours ? 'Envoi…' : 'Continuer'}
              </Button>
            </form>
          )}
          <Button variant="link" className="mt-4 w-full" asChild>
            <Link to="/connexion">Retour à la connexion</Link>
          </Button>
        </CardContent>
      </Card>
    </section>
  )
}
