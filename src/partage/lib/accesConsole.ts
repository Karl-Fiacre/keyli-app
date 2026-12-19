// Niveaux d'accès à la console (docs/ROLES.md, « Accès à la console »).
// Confort d'interface uniquement : la base applique les mêmes limites à
// chaque lecture et action (migration 20261220120000_acces_console_keyli).
export type NiveauConsole = 'terrain' | 'personnel' | 'admin' | 'super_admin'

export type PageConsole =
  | 'indicateurs'
  | 'pilote'
  | 'conversion'
  | 'paiements'
  | 'verifications'
  | 'signalements'
  | 'retours'
  | 'support'
  | 'equipe'
  | 'journal'
  | 'erreurs'

export const LIBELLES_NIVEAU: Record<NiveauConsole, string> = {
  terrain: 'Équipe de terrain',
  personnel: 'Personnel',
  admin: 'Admin',
  super_admin: 'Super admin',
}

const PAGES_ADMIN: PageConsole[] = [
  'indicateurs',
  'pilote',
  'conversion',
  'verifications',
  'signalements',
  'retours',
  'support',
]

// La première page est celle qui s'ouvre à l'arrivée dans la console
export const PAGES_PAR_NIVEAU: Record<NiveauConsole, readonly PageConsole[]> = {
  terrain: ['verifications'],
  personnel: ['support', 'retours'],
  admin: PAGES_ADMIN,
  super_admin: [...PAGES_ADMIN, 'paiements', 'equipe', 'journal', 'erreurs'],
}

export const cheminConsole = (page: PageConsole) => (page === 'indicateurs' ? '/admin' : `/admin/${page}`)

// Page demandée par l'adresse ; nulle si elle n'existe pas
export function pageDuChemin(chemin: string): PageConsole | null {
  const propre = chemin.replace(/\/+$/, '')
  return PAGES_PAR_NIVEAU.super_admin.find((p) => cheminConsole(p) === propre) ?? null
}

export const pageAutorisee = (niveau: NiveauConsole, page: PageConsole) => PAGES_PAR_NIVEAU[niveau].includes(page)

// Journal des actions : libellés lisibles, l'action brute sinon
const LIBELLES_ACTION: Record<string, string> = {
  document_approved: 'Document approuvé',
  document_rejected: 'Document rejeté',
  signalement_reviewed: 'Signalement examiné',
  signalement_resolved: 'Signalement résolu',
  support_suivi: 'Demande de support suivie',
  retour_suivi: 'Retour utilisateur traité',
  verification_retiree: 'Badge du compte retiré',
  verification_bien_retiree: 'Badge du bien retiré',
  compte_suspendu: 'Compte suspendu',
  compte_reactive: 'Compte réactivé',
  nom_agence_modifie: 'Nom d’agence modifié',
  role_modifie: 'Rôle modifié',
  forfait_modifie: 'Forfait modifié',
  formule_negociee: 'Formule négociée',
  personnel_cree: 'Fiche créée',
  personnel_modifie: 'Fiche modifiée',
  personnel_acces_admin: 'Accès admin donné',
  personnel_acces_terrain: 'Accès terrain donné',
  personnel_acces_personnel: 'Accès personnel donné',
  personnel_acces_retire: 'Accès à la console retiré',
  personnel_actif: 'Membre réactivé',
  personnel_pause: 'Membre mis en pause',
  personnel_parti: 'Membre marqué parti',
}

export const libelleAction = (action: string) => LIBELLES_ACTION[action] ?? action.replace(/_/g, ' ')
