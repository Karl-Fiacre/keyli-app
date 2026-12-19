import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { UserPlus } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ChampFormulaire } from '@/components/ChampFormulaire'
import {
  LIBELLES_CATEGORIE_PERSONNEL,
  LIBELLES_STATUT_PERSONNEL,
  useActionPersonnel,
  useEnregistrerPersonnel,
  useEquipe,
  type ActionPersonnel,
  type MembreEquipe,
} from '@/partage/hooks/useEquipe'
import { useAccesConsole } from '@/partage/hooks/useAdmin'
import { messageErreur } from '@/partage/lib/erreurs'
import { formatDate } from '@/partage/lib/format'
import {
  CATEGORIES_PERSONNEL,
  schemaPersonnel,
  type CategoriePersonnel,
  type DonneesPersonnel,
} from '@/partage/lib/validation'
import { VILLES_PILOTE } from '@/partage/lib/villes'
import { cn } from '@/lib/utils'

const champ =
  'flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

const AIDE_CATEGORIE: Record<CategoriePersonnel, string> = {
  terrain: 'Valide les vérifications dans ses villes, et rien d’autre.',
  personnel: 'Traite le support, les demandes de partenariat et les retours.',
  admin: 'Gère toute l’activité, sans les paiements, l’équipe ni la technique.',
}

const LIBELLES_ACCES: Record<CategoriePersonnel, string> = {
  terrain: 'Accès terrain',
  personnel: 'Accès personnel',
  admin: 'Accès admin',
}

// Équipe Keyli : fiches du personnel, des admins et du terrain. Réservée au
// super_admin ; chaque action passe par une fonction contrôlée et journalisée.
export default function AdminEquipe() {
  const superAdmin = useAccesConsole().data?.niveau === 'super_admin'
  const equipe = useEquipe(superAdmin)
  const action = useActionPersonnel()
  const [categorie, setCategorie] = useState<CategoriePersonnel | null>(null)
  // Fiche ouverte : nouvelle (membre nul) ou existante
  const [edition, setEdition] = useState<{ membre: MembreEquipe | null } | null>(null)

  if (!superAdmin) return <Alert variant="erreur">Cette page est réservée au super admin.</Alert>

  const membres = equipe.data ?? []
  const visibles = membres.filter((m) => !categorie || m.categorie === categorie)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Catégorie">
          {[null, ...CATEGORIES_PERSONNEL].map((c) => (
            <Button
              key={c ?? 'tous'}
              size="sm"
              variant={categorie === c ? 'default' : 'outline'}
              aria-pressed={categorie === c}
              onClick={() => setCategorie(c)}
            >
              {c ? LIBELLES_CATEGORIE_PERSONNEL[c] : 'Tous'} (
              {membres.filter((m) => !c || m.categorie === c).length})
            </Button>
          ))}
        </div>
        <Button onClick={() => setEdition({ membre: null })}>
          <UserPlus className="mr-2 h-4 w-4" aria-hidden />
          Nouvelle fiche
        </Button>
      </div>

      {edition && (
        <FormulaireFiche
          key={edition.membre?.id ?? edition.membre?.user_id ?? 'nouvelle'}
          membre={edition.membre}
          categorieInitiale={categorie ?? 'terrain'}
          fermer={() => setEdition(null)}
        />
      )}

      {action.isError && <Alert variant="erreur">{messageErreur(action.error)}</Alert>}
      {equipe.isPending && <p className="text-muted-foreground">Chargement…</p>}
      {equipe.isError && <Alert variant="erreur">{messageErreur(equipe.error)}</Alert>}
      {equipe.isSuccess && visibles.length === 0 && (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Aucune fiche dans cette catégorie.
        </p>
      )}

      <ul className="grid gap-4 xl:grid-cols-2">
        {visibles.map((m) => (
          <FicheMembre
            key={m.id ?? m.user_id}
            membre={m}
            occupe={action.isPending}
            agir={(a) => action.mutate(a)}
            modifier={() => setEdition({ membre: m })}
          />
        ))}
      </ul>

      <section className="rounded-lg border bg-card p-5 text-sm">
        <h2 className="font-semibold">Donner l’accès à la console</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
          <li>Créez sa fiche dans la bonne catégorie, avec son adresse email : la catégorie fixe ses droits.</li>
          <li>La personne crée elle-même son compte sur le site Keyli avec cette adresse et la confirme.</li>
          <li>Touchez « Donner l’accès » sur sa fiche.</li>
          <li>
            Ajoutez son adresse dans Cloudflare : Zero Trust → Access → Applications → Keyli Admin → Stratégies.
          </li>
          <li>À sa première connexion à la console, elle active la double authentification.</li>
        </ol>
      </section>
    </div>
  )
}

function FicheMembre({
  membre: m,
  occupe,
  agir,
  modifier,
}: {
  membre: MembreEquipe
  occupe: boolean
  agir: (a: ActionPersonnel) => void
  modifier: () => void
}) {
  // Retrait d'accès et départ : demandés deux fois
  const [aConfirmer, setAConfirmer] = useState<ActionPersonnel | null>(null)
  const id = m.id
  // Admin : rôle du compte ; terrain et personnel : compte relié à la fiche
  const acces = m.role_compte === 'admin' || m.role_compte === 'super_admin' || (!!id && !!m.user_id)

  return (
    <li className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{`${m.prenom} ${m.nom}`.trim() || m.email}</p>
          <p className="break-words text-xs text-muted-foreground">
            {[
              LIBELLES_CATEGORIE_PERSONNEL[m.categorie],
              m.fonction,
              m.villes.join(', '),
              m.date_entree && `depuis le ${formatDate(m.date_entree)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {m.statut !== 'actif' && (
            <Pastille className="bg-pending/15 text-pending-texte">{LIBELLES_STATUT_PERSONNEL[m.statut]}</Pastille>
          )}
          {acces && (
            <Pastille className="bg-success/15 text-success-texte">
              {m.role_compte === 'super_admin' ? 'Super admin' : LIBELLES_ACCES[m.categorie]}
            </Pastille>
          )}
        </div>
      </div>

      <p className="break-words text-sm">
        {m.telephone && (
          <a href={`tel:${m.telephone}`} className="text-primary-glow hover:underline">
            {m.telephone}
          </a>
        )}
        {m.telephone && m.email && ' · '}
        {m.email && (
          <a href={`mailto:${m.email}`} className="text-primary-glow hover:underline">
            {m.email}
          </a>
        )}
      </p>
      {acces && (
        <p className="text-xs text-muted-foreground">
          Double authentification {m.double_auth ? 'active' : 'pas encore activée'}
          {m.derniere_connexion ? ` · dernière connexion le ${formatDate(m.derniere_connexion)}` : ''}
        </p>
      )}
      {m.note && <p className="whitespace-pre-line text-sm">{m.note}</p>}
      {!id && (
        <p className="text-xs text-muted-foreground">
          Ce compte a accès à la console mais n’a pas encore de fiche.
        </p>
      )}

      {aConfirmer ? (
        <div className="space-y-2 rounded-lg border border-pending/40 bg-pending/10 p-3 text-sm" role="alert">
          <p>
            {aConfirmer.action === 'statut'
              ? `Marquer ${m.prenom} « ${LIBELLES_STATUT_PERSONNEL[aConfirmer.statut]} » ?`
              : `Retirer l’accès à la console de ${m.prenom} ?`}
            {acces && ' L’accès à la console s’arrête aussitôt. Pensez à retirer aussi son email de Cloudflare.'}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={occupe}
              onClick={() => {
                agir(aConfirmer)
                setAConfirmer(null)
              }}
            >
              Confirmer
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAConfirmer(null)}>
              Annuler
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={modifier}>
            {id ? 'Modifier' : 'Compléter la fiche'}
          </Button>
          {id && m.email && m.statut === 'actif' && !acces && (
            <Button size="sm" disabled={occupe} onClick={() => agir({ id, action: 'donner_acces' })}>
              Donner l’accès
            </Button>
          )}
          {id && acces && m.role_compte !== 'super_admin' && (
            <Button
              size="sm"
              variant="outline"
              disabled={occupe}
              onClick={() => setAConfirmer({ id, action: 'retirer_acces' })}
            >
              Retirer l’accès
            </Button>
          )}
          {id && m.statut !== 'actif' && (
            <Button
              size="sm"
              variant="outline"
              disabled={occupe}
              onClick={() => agir({ id, action: 'statut', statut: 'actif' })}
            >
              Réactiver
            </Button>
          )}
          {id && m.statut === 'actif' && m.role_compte !== 'super_admin' && (
            <>
              <Button
                size="sm"
                variant="ghost"
                disabled={occupe}
                onClick={() => setAConfirmer({ id, action: 'statut', statut: 'pause' })}
              >
                Mettre en pause
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={occupe}
                onClick={() => setAConfirmer({ id, action: 'statut', statut: 'parti' })}
              >
                Marquer parti
              </Button>
            </>
          )}
        </div>
      )}
    </li>
  )
}

function Pastille({ className, children }: { className: string; children: string }) {
  return <span className={cn('rounded-pill px-2.5 py-0.5 text-xs font-semibold', className)}>{children}</span>
}

function FormulaireFiche({
  membre: m,
  categorieInitiale,
  fermer,
}: {
  membre: MembreEquipe | null
  categorieInitiale: CategoriePersonnel
  fermer: () => void
}) {
  const enregistrement = useEnregistrerPersonnel()
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<DonneesPersonnel>({
    resolver: zodResolver(schemaPersonnel),
    defaultValues: {
      categorie: m?.categorie ?? categorieInitiale,
      prenom: m?.prenom ?? '',
      nom: m?.nom ?? '',
      telephone: m?.telephone ?? '+225 ',
      email: m?.email ?? '',
      fonction: m?.fonction ?? '',
      villes: m?.villes ?? [],
      dateEntree: m?.date_entree ?? '',
      note: m?.note ?? '',
    },
  })
  const categorie = watch('categorie')

  return (
    <form
      onSubmit={handleSubmit((d) => enregistrement.mutate({ id: m?.id ?? null, d }, { onSuccess: fermer }))}
      noValidate
      className="space-y-4 rounded-lg border bg-card p-5"
      aria-labelledby="titre-fiche"
    >
      <h2 id="titre-fiche" className="text-lg font-semibold">
        {m?.id ? `Modifier la fiche de ${m.prenom} ${m.nom}` : 'Nouvelle fiche'}
      </h2>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Catégorie</legend>
        <div className="grid gap-2 md:grid-cols-3">
          {CATEGORIES_PERSONNEL.map((c) => (
            <label
              key={c}
              className={cn(
                'flex cursor-pointer gap-2 rounded-lg border p-3 text-sm',
                categorie === c ? 'border-primary-glow bg-secondary/60' : 'hover:bg-secondary/40',
              )}
            >
              <input type="radio" value={c} className="mt-0.5 accent-primary" {...register('categorie')} />
              <span>
                <span className="font-medium">{LIBELLES_CATEGORIE_PERSONNEL[c]}</span>
                <span className="block text-xs text-muted-foreground">{AIDE_CATEGORIE[c]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <ChampFormulaire libelle="Prénom" erreur={errors.prenom?.message}>
          {(a) => <Input {...a} maxLength={80} {...register('prenom')} />}
        </ChampFormulaire>
        <ChampFormulaire libelle="Nom" erreur={errors.nom?.message}>
          {(a) => <Input {...a} maxLength={80} {...register('nom')} />}
        </ChampFormulaire>
        <ChampFormulaire libelle="Téléphone" erreur={errors.telephone?.message}>
          {(a) => <Input {...a} type="tel" {...register('telephone')} />}
        </ChampFormulaire>
        <ChampFormulaire
          libelle={categorie === 'admin' ? 'Email' : 'Email (pour l’accès à la console)'}
          erreur={errors.email?.message}
        >
          {(a) => <Input {...a} type="email" {...register('email')} />}
        </ChampFormulaire>
        <ChampFormulaire libelle="Fonction" erreur={errors.fonction?.message}>
          {(a) => (
            <Input {...a} maxLength={120} placeholder="Ex. : agent de vérification" {...register('fonction')} />
          )}
        </ChampFormulaire>
        <ChampFormulaire libelle="Date d’entrée (facultatif)" erreur={errors.dateEntree?.message}>
          {(a) => <Input {...a} type="date" {...register('dateEntree')} />}
        </ChampFormulaire>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          Villes{categorie === 'terrain' ? '' : ' (facultatif)'}
        </legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {VILLES_PILOTE.map((v) => (
            <label key={v} className="flex items-center gap-2 text-sm">
              <input type="checkbox" value={v} className="accent-primary" {...register('villes')} />
              {v}
            </label>
          ))}
        </div>
        {errors.villes?.message && (
          <p className="mt-1 text-sm text-destructive-texte" role="alert">
            {errors.villes.message}
          </p>
        )}
      </fieldset>

      <ChampFormulaire libelle="Note (facultatif)" erreur={errors.note?.message}>
        {(a) => <textarea {...a} rows={2} maxLength={2000} className={champ} {...register('note')} />}
      </ChampFormulaire>

      {enregistrement.isError && <Alert variant="erreur">{messageErreur(enregistrement.error)}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={enregistrement.isPending}>
          {enregistrement.isPending ? 'Enregistrement…' : 'Enregistrer la fiche'}
        </Button>
        <Button type="button" variant="ghost" onClick={fermer}>
          Annuler
        </Button>
      </div>
    </form>
  )
}
