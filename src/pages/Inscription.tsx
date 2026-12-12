import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChampFormulaire } from '@/components/ChampFormulaire'
import { EtapeCodeSms } from '@/components/compte/EtapeCodeSms'
import { IndicateurRobustesse } from '@/components/IndicateurRobustesse'
import { useInscription } from '@/partage/hooks/useCompte'
import { messageErreur } from '@/partage/lib/erreurs'
import { normaliserMobileCI } from '@/partage/lib/telephone'
import {
  schemaInscription,
  type DonneesInscription,
  type MoyenInscription,
  type RoleInscription,
} from '@/partage/lib/validation'
import { cn } from '@/lib/utils'
import { Revele } from '@/components/animation/Revele'
import { PanneauPhotos } from '@/components/animation/PanneauPhotos'
import { useTitrePage } from '@/hooks/useTitrePage'
import { suivre } from '@/lib/suivi'

// Inscription (docs/MODULES/auth.md) : choix du rôle (jamais admin), nom
// d'agence obligatoire pour une agence, indicateur de robustesse. Compte ouvert
// avec un numéro mobile ivoirien (code par SMS) ou un email (lien reçu) : la
// vérification est obligatoire avant toute connexion.
const ROLES: Array<{
  valeur: RoleInscription
  titre: string
  description: string
}> = [
  {
    valeur: 'user',
    titre: 'Je cherche un logement',
    description: 'Louer ou acheter, contacter les propriétaires.',
  },
  {
    valeur: 'owner',
    titre: 'Je suis propriétaire',
    description: 'Publier et gérer mes biens.',
  },
  {
    valeur: 'agency',
    titre: 'Je suis une agence',
    description: 'Gérer un portefeuille et une équipe.',
  },
]

const MOYENS: Array<{ valeur: MoyenInscription; titre: string }> = [
  { valeur: 'telephone', titre: 'Numéro mobile' },
  { valeur: 'email', titre: 'Adresse email' },
]

export default function Inscription() {
  useTitrePage(
    'Créer un compte',
    'Créez gratuitement votre compte Keyli pour chercher un logement vérifié en Côte d’Ivoire, ou publier vos biens.',
  )
  const inscription = useInscription()
  const naviguer = useNavigate()
  // Numéro en attente du code SMS (dernière étape)
  const [aVerifier, setAVerifier] = useState<{ telephone: string; motDePasse: string } | null>(null)
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<DonneesInscription>({
    resolver: zodResolver(schemaInscription),
    defaultValues: {
      moyen: 'telephone',
      role: 'user',
      nomAgence: '',
      prenom: '',
      nom: '',
      telephone: '',
      email: '',
      motDePasse: '',
      confirmation: '',
      cgu: false,
    },
  })
  const role = watch('role')
  const moyen = watch('moyen')
  const parNumero = moyen === 'telephone'
  const motDePasse = watch('motDePasse')

  const envoyer = handleSubmit((d) =>
    inscription.mutate(d, {
      onSuccess: () => {
        suivre('inscription')
        const telephone = d.moyen === 'telephone' ? normaliserMobileCI(d.telephone ?? '') : null
        if (telephone) setAVerifier({ telephone, motDePasse: d.motDePasse })
        else naviguer(`/verifier-email?email=${encodeURIComponent(d.email)}`)
      },
    }),
  )

  return (
    <section className="container py-8 lg:py-12">
      <div className="grid items-start gap-10 lg:grid-cols-2">
        {/* Grand écran : photos de logements à gauche, comme l'application.
          Le formulaire est long : le panneau reste visible pendant le défilement,
          sous l'en-tête du site (fixe, 65 px) */}
        <PanneauPhotos className="hidden h-[min(760px,calc(100vh-7rem))] min-h-[520px] rounded-accueil shadow-lift lg:sticky lg:top-24 lg:block" />
        <div className="flex justify-center">
          <Revele effet="profondeur" className="w-full max-w-lg">
            <Card className="w-full">
              <CardHeader>
                <CardTitle>{aVerifier ? 'Vérifiez votre numéro' : 'Créer un compte Keyli'}</CardTitle>
                {!aVerifier && (
                  <CardDescription>
                    Gratuit pour chercher un logement. Les propriétaires et agences choisissent ensuite un forfait.
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent>
                {aVerifier && (
                  <EtapeCodeSms
                    {...aVerifier}
                    onVerifie={() => naviguer('/tableau-de-bord', { replace: true })}
                    onRetour={() => setAVerifier(null)}
                  />
                )}
                {/* Masqué, pas démonté : « Modifier mon numéro » retrouve la saisie */}
                <form hidden={!!aVerifier} onSubmit={envoyer} noValidate className="space-y-5">
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-semibold">Vous êtes</legend>
                    <div role="radiogroup" aria-label="Type de compte" className="grid gap-2 sm:grid-cols-3">
                      {ROLES.map((r) => (
                        <button
                          key={r.valeur}
                          type="button"
                          role="radio"
                          aria-checked={role === r.valeur}
                          onClick={() => setValue('role', r.valeur, { shouldValidate: true })}
                          className={cn(
                            'rounded-lg border p-3 text-left transition-[colors,transform] duration-150 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0',
                            role === r.valeur
                              ? 'border-primary bg-secondary ring-2 ring-primary'
                              : 'hover:bg-secondary',
                          )}
                        >
                          <span className="block text-sm font-semibold">{r.titre}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">{r.description}</span>
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  {role === 'agency' && (
                    <ChampFormulaire
                      libelle="Nom de l'agence (raison sociale)"
                      erreur={errors.nomAgence?.message}
                      aide={
                        <p className="text-xs text-muted-foreground">
                          Tel qu'il figure sur votre registre de commerce : il sera figé après vérification.
                        </p>
                      }
                    >
                      {(a) => <Input {...a} autoComplete="organization" {...register('nomAgence')} />}
                    </ChampFormulaire>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <ChampFormulaire libelle="Prénom" erreur={errors.prenom?.message}>
                      {(a) => <Input {...a} autoComplete="given-name" {...register('prenom')} />}
                    </ChampFormulaire>
                    <ChampFormulaire libelle="Nom" erreur={errors.nom?.message}>
                      {(a) => <Input {...a} autoComplete="family-name" {...register('nom')} />}
                    </ChampFormulaire>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="S’inscrire avec"
                    className="grid grid-cols-2 gap-1 rounded-lg bg-secondary p-1"
                  >
                    {MOYENS.map((m) => (
                      <button
                        key={m.valeur}
                        type="button"
                        role="radio"
                        aria-checked={moyen === m.valeur}
                        onClick={() => setValue('moyen', m.valeur)}
                        className={cn(
                          'rounded-md px-3 py-2 text-sm font-semibold transition-colors duration-150',
                          moyen === m.valeur
                            ? 'bg-background text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {m.titre}
                      </button>
                    ))}
                  </div>

                  <ChampFormulaire
                    libelle={parNumero ? 'Numéro mobile (Côte d’Ivoire)' : 'Téléphone (facultatif)'}
                    erreur={errors.telephone?.message}
                    aide={
                      parNumero && (
                        <p className="text-xs text-muted-foreground">
                          Orange, MTN ou Moov. Vous recevrez un code par SMS pour le vérifier.
                        </p>
                      )
                    }
                  >
                    {(a) => (
                      <Input
                        {...a}
                        type="tel"
                        placeholder="+225 07 00 00 00 00"
                        autoComplete="tel"
                        {...register('telephone')}
                      />
                    )}
                  </ChampFormulaire>

                  {!parNumero && (
                    <ChampFormulaire libelle="Adresse email" erreur={errors.email?.message}>
                      {(a) => <Input {...a} type="email" autoComplete="email" {...register('email')} />}
                    </ChampFormulaire>
                  )}

                  <ChampFormulaire
                    libelle="Mot de passe"
                    erreur={errors.motDePasse?.message}
                    aide={<IndicateurRobustesse motDePasse={motDePasse} />}
                  >
                    {(a) => <Input {...a} type="password" autoComplete="new-password" {...register('motDePasse')} />}
                  </ChampFormulaire>
                  {errors.motDePasse && <IndicateurRobustesse motDePasse={motDePasse} />}

                  <ChampFormulaire libelle="Confirmer le mot de passe" erreur={errors.confirmation?.message}>
                    {(a) => <Input {...a} type="password" autoComplete="new-password" {...register('confirmation')} />}
                  </ChampFormulaire>

                  <div className="space-y-1">
                    <label className="flex items-start gap-3 text-sm">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 accent-primary"
                        aria-invalid={!!errors.cgu}
                        aria-describedby={errors.cgu ? 'erreur-cgu' : undefined}
                        {...register('cgu')}
                      />
                      <span>
                        J’accepte les{' '}
                        <Link
                          to="/conditions"
                          target="_blank"
                          className="font-semibold text-primary-glow hover:underline"
                        >
                          conditions générales d’utilisation
                        </Link>{' '}
                        et j’ai lu la{' '}
                        <Link
                          to="/confidentialite"
                          target="_blank"
                          className="font-semibold text-primary-glow hover:underline"
                        >
                          politique de confidentialité
                        </Link>
                        .
                      </span>
                    </label>
                    {errors.cgu && (
                      <p id="erreur-cgu" className="text-xs font-medium text-destructive-texte">
                        {errors.cgu.message}
                      </p>
                    )}
                  </div>

                  {inscription.isError && <Alert variant="erreur">{messageErreur(inscription.error)}</Alert>}

                  <Button type="submit" className="w-full" disabled={inscription.isPending}>
                    {inscription.isPending ? 'Création du compte…' : 'Créer mon compte'}
                  </Button>
                  <p className="text-center text-sm text-muted-foreground">
                    Déjà inscrit ?{' '}
                    <Link to="/connexion" className="font-semibold text-primary-glow hover:underline">
                      Se connecter
                    </Link>
                  </p>
                </form>
              </CardContent>
            </Card>
          </Revele>
        </div>
      </div>
    </section>
  )
}
