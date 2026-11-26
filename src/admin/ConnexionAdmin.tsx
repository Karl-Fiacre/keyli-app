import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChampFormulaire } from '@/components/ChampFormulaire'
import { useConnexion } from '@/partage/hooks/useCompte'
import { useSession } from '@/partage/hooks/useSession'
import { messageErreur } from '@/partage/lib/erreurs'
import { schemaConnexion, type DonneesConnexion } from '@/partage/lib/validation'
import { useTitrePage } from '@/hooks/useTitrePage'
import { URL_SITE_PUBLIC } from '@/admin/adresses'

// Connexion à la console : email et mot de passe uniquement (pas
// d'inscription ni de connexion Google/Apple ici), puis second facteur sur
// /admin (DoubleAuthAdmin). Le mot de passe oublié se gère sur le site public.
export default function ConnexionAdmin() {
  useTitrePage('Connexion — Administration')
  const { session } = useSession()
  const connexion = useConnexion()
  const naviguer = useNavigate()
  const etat = useLocation().state as { depuis?: string } | null
  const destination = etat?.depuis?.startsWith('/admin') ? etat.depuis : '/admin'
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DonneesConnexion>({
    resolver: zodResolver(schemaConnexion),
    defaultValues: { email: '', motDePasse: '' },
  })

  if (session) return <Navigate to={destination} replace />

  const envoyer = handleSubmit((d) =>
    connexion.mutate(d, { onSuccess: () => naviguer(destination, { replace: true }) }),
  )

  return (
    <section className="container flex justify-center py-12">
      <Card className="kf-panneau-ouvre w-full max-w-md">
        <CardHeader>
          <CardTitle>Console d'administration</CardTitle>
          <CardDescription>Réservée à l'équipe Keyli. Un code de double authentification sera demandé.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={envoyer} noValidate className="space-y-5">
            <ChampFormulaire libelle="Adresse email" erreur={errors.email?.message}>
              {(a) => <Input {...a} type="email" autoComplete="username" {...register('email')} />}
            </ChampFormulaire>
            <ChampFormulaire libelle="Mot de passe" erreur={errors.motDePasse?.message}>
              {(a) => <Input {...a} type="password" autoComplete="current-password" {...register('motDePasse')} />}
            </ChampFormulaire>
            <div className="text-right">
              <a
                href={`${URL_SITE_PUBLIC}/mot-de-passe-oublie`}
                className="text-sm font-semibold text-primary-glow hover:underline"
              >
                Mot de passe oublié ?
              </a>
            </div>
            {connexion.isError && <Alert variant="erreur">{messageErreur(connexion.error)}</Alert>}
            <Button type="submit" className="w-full" disabled={connexion.isPending}>
              {connexion.isPending ? 'Connexion…' : 'Se connecter'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  )
}
