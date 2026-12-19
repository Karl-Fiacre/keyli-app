import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, BadgeCheck, Flag } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { KpiCard } from '@/components/dashboard/KpiCard'
import { DonutChart } from '@/components/dashboard/DonutChart'
import { GraphiqueActivite } from '@/components/dashboard/GraphiqueActivite'
import { JaugeRadiale } from '@/components/dashboard/JaugeRadiale'
import { PanneauConsole } from '@/components/dashboard/PanneauConsole'
import { useActiviteQuotidienne, useIndicateurs } from '@/partage/hooks/useAdmin'
import { messageErreur } from '@/partage/lib/erreurs'
import { formatXof } from '@/partage/lib/format'
import { cn } from '@/lib/utils'

// Cibles du pilote (PRD §4.2, docs/MODULES/admin.md) — aucun autre seuil
const CIBLE_VERIFICATION = 70
const CIBLE_NOTE = 4
const CIBLE_ANNONCES = 500

const nombre = (v: number | string | null | undefined) => new Intl.NumberFormat('fr-FR').format(Number(v ?? 0))

// Centre de contrôle (console sombre néon, 2026-12-11) : objectifs du pilote
// en jauges, activité des 30 derniers jours, files à traiter, flux du mois.
// Toutes les valeurs viennent de la base (admin_indicateurs_keyli,
// admin_activite_quotidienne_keyli) : rien n'est recalculé ici.
export default function AdminIndicateurs() {
  const indicateurs = useIndicateurs()
  const activite = useActiviteQuotidienne().data ?? []
  const serie = (cle: 'inscriptions' | 'vues' | 'contacts') => activite.map((j) => Number(j[cle]))
  if (indicateurs.isPending) return <SqueletteCentre />
  if (indicateurs.isError) return <Alert variant="erreur">{messageErreur(indicateurs.error)}</Alert>
  const i = indicateurs.data

  const taux = i.taux_verification === null ? null : Number(i.taux_verification)
  const note = i.note_moyenne === null ? null : Number(i.note_moyenne)
  const annonces = Number(i.annonces_visibles)
  const verre = 'console-verre rounded-2xl border-0 bg-transparent'

  return (
    <div className="space-y-6">
      <PanneauConsole surtitre="Pilote national" titre="Objectifs" rang={0}>
        <div className="grid gap-6 md:grid-cols-3">
          <JaugeRadiale
            libelle="Annonceurs vérifiés"
            valeur={taux}
            cible={CIBLE_VERIFICATION}
            formater={(n) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`}
            libelleCible={`≥ ${CIBLE_VERIFICATION} %`}
            detail={`${nombre(i.annonceurs_verifies)} sur ${nombre(Number(i.proprietaires) + Number(i.agences))} propriétaires et agences`}
            rang={0}
          />
          <JaugeRadiale
            libelle="Note moyenne"
            valeur={note}
            cible={CIBLE_NOTE}
            formater={(n) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}`}
            libelleCible={`≥ ${CIBLE_NOTE.toLocaleString('fr-FR', { minimumFractionDigits: 1 })} / 5`}
            detail={`${nombre(i.avis)} avis publiés`}
            rang={1}
          />
          <JaugeRadiale
            libelle="Annonces visibles"
            valeur={annonces}
            cible={CIBLE_ANNONCES}
            formater={(n) => nombre(Math.round(n))}
            libelleCible={`${CIBLE_ANNONCES} propriétés`}
            detail={`${nombre(i.annonces_publiees)} publiées, dont ${nombre(i.annonces_verifiees)} vérifiées`}
            rang={2}
          />
        </div>
      </PanneauConsole>

      <div className="grid gap-6 xl:grid-cols-3">
        <PanneauConsole surtitre="Temps réel" titre="Activité des 30 derniers jours" rang={1} className="xl:col-span-2">
          <GraphiqueActivite
            jours={activite.map((j) => j.jour)}
            series={[
              { cle: 'vues', libelle: 'Vues', couleur: 'hsl(var(--neon))', points: serie('vues') },
              { cle: 'contacts', libelle: 'Contacts', couleur: 'hsl(var(--neon-2))', points: serie('contacts') },
              { cle: 'inscriptions', libelle: 'Inscriptions', couleur: 'hsl(var(--neon-3))', points: serie('inscriptions') },
            ]}
          />
        </PanneauConsole>
        <PanneauConsole surtitre="Communauté" titre="Comptes par profil" rang={2}>
          <DonutChart
            titreCentre="comptes"
            segments={[
              { libelle: 'Chercheurs', valeur: Number(i.chercheurs), couleur: 'hsl(var(--neon-2))' },
              { libelle: 'Propriétaires', valeur: Number(i.proprietaires), couleur: 'hsl(var(--neon))' },
              { libelle: 'Agences', valeur: Number(i.agences), couleur: 'hsl(var(--neon-3))' },
            ]}
          />
        </PanneauConsole>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FileATraiter
          vers="/admin/verifications"
          libelle="Documents en attente"
          action="Ouvrir la file de vérification"
          nombre={Number(i.documents_en_attente)}
          icone={BadgeCheck}
          rang={3}
        />
        <FileATraiter
          vers="/admin/signalements"
          libelle="Signalements en attente"
          action="Ouvrir la file de modération"
          nombre={Number(i.signalements_en_attente)}
          icone={Flag}
          rang={4}
        />
      </div>

      <div>
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-turquoise">Flux du mois</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <KpiCard
            className={verre}
            libelle="Comptes"
            nombre={Number(i.comptes_total)}
            rang={5}
            detail={`${nombre(i.chercheurs)} chercheurs · ${nombre(i.proprietaires)} propriétaires · ${nombre(i.agences)} agences`}
          />
          <KpiCard className={verre} libelle="Abonnements en cours" nombre={Number(i.abonnements_actifs)} rang={6} />
          {/* Vide pour un admin : les revenus sont réservés au super_admin */}
          {i.encaisse_30j !== null && (
            <KpiCard
              className={verre}
              libelle="Encaissé (30 j)"
              nombre={Number(i.encaisse_30j)}
              formater={(n) => formatXof(Math.round(n))}
              rang={7}
            />
          )}
          <KpiCard
            className={verre}
            libelle="Inscriptions (30 j)"
            nombre={Number(i.inscriptions_30j)}
            rang={8}
            serie={serie('inscriptions')}
          />
          <KpiCard className={verre} libelle="Vues d'annonces (30 j)" nombre={Number(i.vues_30j)} rang={9} serie={serie('vues')} />
          <KpiCard
            className={verre}
            libelle="Premiers contacts (30 j)"
            nombre={Number(i.contacts_30j)}
            rang={10}
            serie={serie('contacts')}
          />
        </div>
      </div>
    </div>
  )
}

// File à traiter : lien vers la file, voyant orange qui pulse tant qu'il
// reste des éléments, vert sinon
function FileATraiter({
  vers,
  libelle,
  action,
  nombre: n,
  icone: Icone,
  rang,
}: {
  vers: string
  libelle: string
  action: string
  nombre: number
  icone: typeof Flag
  rang: number
}) {
  const vide = n === 0
  return (
    <Link
      to={vers}
      className="console-verre kf-cascade group flex items-center gap-4 rounded-2xl p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ '--kf-delai': `${rang * 60}ms` } as CSSProperties}
    >
      <span
        className={cn(
          'relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border',
          vide ? 'border-success/40 bg-success/10 text-success' : 'border-pending/40 bg-pending/10 text-pending',
        )}
        aria-hidden
      >
        {!vide && <span className="kf-pulsation absolute inset-0 rounded-xl border border-pending" />}
        <Icone className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-muted-foreground">{libelle}</span>
        <span className="block text-3xl font-bold tabular-nums">{nombre(n)}</span>
        <span className="block text-xs text-muted-foreground">{vide ? 'Rien en attente' : action}</span>
      </span>
      <ArrowUpRight
        className="h-5 w-5 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-turquoise"
        aria-hidden
      />
    </Link>
  )
}

// Chargement : silhouettes des panneaux (lueur kf-squelette)
function SqueletteCentre() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Chargement des indicateurs">
      <div className="kf-squelette h-52 rounded-2xl" />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="kf-squelette h-80 rounded-2xl xl:col-span-2" />
        <div className="kf-squelette h-80 rounded-2xl" />
      </div>
    </div>
  )
}
