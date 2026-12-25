// Guide de visite du site (demande du porteur, 2026-12-24 ;
// docs/MODULES/guide-visite.md) : règles pures, sans affichage.
// Le parcours s'adapte au visiteur : son but (chercher ou publier), s'il est
// déjà connecté, et les éléments réellement présents à l'écran.

export type ParcoursGuide = 'chercheur' | 'annonceur'

export type EtapeGuide = {
  id: string
  // Page où se trouve l'élément ; le guide y conduit le visiteur
  page: '/' | '/recherche' | '/partenaires'
  // Élément désigné : attribut data-guide de la page
  cible: string
  titre: string
  texte: string
  // Sans objet pour une personne déjà connectée
  visiteurSeul?: boolean
  // Bouton d'action de la dernière bulle
  action?: { libelle: string; vers: string }
}

export const PARCOURS: Record<ParcoursGuide, EtapeGuide[]> = {
  chercheur: [
    {
      id: 'recherche',
      page: '/',
      cible: 'recherche-rapide',
      titre: 'Dites ce que vous cherchez',
      texte: 'Séjour, location ou achat : choisissez une commune, un budget ou des dates, puis lancez la recherche.',
    },
    {
      id: 'badge',
      page: '/',
      cible: 'garanties',
      titre: 'Repérez le badge « Vérifié »',
      texte: 'L’équipe Keyli a contrôlé les pièces de cet annonceur. Visitez toujours le bien avant de payer.',
    },
    {
      id: 'vue',
      page: '/',
      cible: 'vue',
      titre: 'Passez de la liste à la carte',
      texte: 'La carte montre où se trouvent les biens. La position est approximative, pour protéger les annonceurs.',
    },
    {
      id: 'filtres',
      page: '/recherche',
      cible: 'filtres',
      titre: 'Gardez seulement ce qui vous convient',
      texte: 'Type de bien, prix, pièces, équipements : la liste se met à jour à chaque choix.',
    },
    {
      id: 'autour',
      page: '/recherche',
      cible: 'autour',
      titre: 'Cherchez autour de vous',
      texte: 'De 1 à 10 km. Votre position n’est demandée que si vous touchez ce bouton, et Keyli ne l’enregistre pas.',
    },
    {
      id: 'alerte',
      page: '/recherche',
      cible: 'alerte',
      titre: 'Laissez les annonces venir à vous',
      texte: 'Choisissez vos filtres, créez une alerte : Keyli vous prévient quand un bien correspond.',
    },
    {
      id: 'annonce',
      page: '/recherche',
      cible: 'annonce',
      titre: 'Ouvrez une annonce',
      texte: 'Photos, distance, message à l’annonceur, visite ou réservation : tout est sur la fiche. Le cœur la garde en favori.',
    },
    {
      id: 'compte',
      page: '/recherche',
      cible: 'compte',
      titre: 'Créez votre compte gratuit',
      texte: 'Il permet d’écrire aux annonceurs, de demander une visite et de garder vos favoris.',
      visiteurSeul: true,
      action: { libelle: 'Créer mon compte', vers: '/inscription' },
    },
  ],
  annonceur: [
    {
      id: 'confiance',
      page: '/',
      cible: 'garanties',
      titre: 'Gagnez la confiance des clients',
      texte: 'Nous contrôlons votre pièce d’identité, et le registre de commerce des agences. Vous recevez le badge « Vérifié ».',
    },
    {
      id: 'vitrine',
      page: '/',
      cible: 'annonce',
      titre: 'Votre bien apparaîtra ici',
      texte: 'En liste et sur la carte, sans révéler l’adresse exacte. Loué ou occupé ? Vous le retirez, puis le remettez, en un geste.',
    },
    {
      id: 'accompagnement',
      page: '/partenaires',
      cible: 'partenaire',
      titre: 'Faites-vous aider si vous le souhaitez',
      texte: 'Plusieurs biens, une agence, un hôtel ? Laissez vos coordonnées : l’équipe vous accompagne.',
    },
    {
      id: 'publier',
      page: '/partenaires',
      cible: 'compte',
      titre: 'Publiez votre première annonce',
      texte: 'Créez un compte propriétaire ou agence. La publication est gratuite jusqu’au 31 décembre 2027.',
      visiteurSeul: true,
      action: { libelle: 'Créer mon compte', vers: '/inscription' },
    },
  ],
}

// Étapes à montrer : la numérotation reste continue même si un élément manque
export function etapesUtiles(parcours: ParcoursGuide, connecte: boolean, absentes: ReadonlySet<string>): EtapeGuide[] {
  return PARCOURS[parcours].filter((e) => !(e.visiteurSeul && connecte) && !absentes.has(e.id))
}

export type Boite = { x: number; y: number; l: number; h: number }
export type Cote = 'dessous' | 'dessus' | 'droite' | 'gauche' | 'pose'

const MARGE = 12 // distance minimale au bord de l'écran
const ECART = 22 // place de la flèche entre l'élément et la bulle

const borner = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)))

// Place la bulle à côté de l'élément sans jamais sortir de l'écran ni le
// cacher ; si l'élément prend tout l'écran, la bulle se pose en bas.
export function placerBulle(
  cible: Boite,
  bulle: { l: number; h: number },
  ecran: { l: number; h: number },
): { x: number; y: number; cote: Cote; fleche: number } {
  const xAligne = borner(cible.x + cible.l / 2 - bulle.l / 2, MARGE, ecran.l - bulle.l - MARGE)
  const yAligne = borner(cible.y + cible.h / 2 - bulle.h / 2, MARGE, ecran.h - bulle.h - MARGE)
  const flecheX = borner(cible.x + cible.l / 2 - xAligne, 24, bulle.l - 24)
  const flecheY = borner(cible.y + cible.h / 2 - yAligne, 24, bulle.h - 24)

  const dessous = cible.y + cible.h + ECART
  if (dessous + bulle.h + MARGE <= ecran.h) return { x: xAligne, y: dessous, cote: 'dessous', fleche: flecheX }
  const droite = cible.x + cible.l + ECART
  if (droite + bulle.l + MARGE <= ecran.l) return { x: droite, y: yAligne, cote: 'droite', fleche: flecheY }
  const gauche = cible.x - ECART - bulle.l
  if (gauche >= MARGE) return { x: gauche, y: yAligne, cote: 'gauche', fleche: flecheY }
  const dessus = cible.y - ECART - bulle.h
  if (dessus >= MARGE) return { x: xAligne, y: dessus, cote: 'dessus', fleche: flecheX }
  return { x: xAligne, y: ecran.h - bulle.h - MARGE, cote: 'pose', fleche: flecheX }
}

// Guide déjà vu (ou refusé) : il ne s'ouvre plus tout seul. Augmenter la
// version si le parcours change assez pour mériter d'être revu.
const CLE = 'keyli.guide'
const VERSION = 1

export function guideDejaVu(): boolean {
  try {
    return Number(localStorage.getItem(CLE)) >= VERSION
  } catch {
    // Stockage indisponible : ne pas s'imposer à chaque page
    return true
  }
}

export function marquerGuideVu() {
  try {
    localStorage.setItem(CLE, String(VERSION))
  } catch {
    // Stockage indisponible (navigation privée) : rien à retenir
  }
}

// Ouverture à la demande (accueil, aide, pied de page)
export const EVENEMENT_GUIDE = 'keyli:guide'
export const ouvrirGuide = () => window.dispatchEvent(new Event(EVENEMENT_GUIDE))
