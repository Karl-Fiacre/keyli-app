// Traduction en français des erreurs renvoyées par Supabase (Auth et base).
// Les messages techniques ne sont jamais affichés tels quels à l'utilisateur.

interface ErreurSupabase {
  message?: string
  code?: string
  status?: number
}

const MESSAGES_AUTH: Array<[RegExp, string]> = [
  [/invalid login credentials/i, 'Identifiant ou mot de passe incorrect.'],
  [/email not confirmed/i, "Votre adresse email n'est pas encore confirmée. Ouvrez le lien reçu par email."],
  [
    /phone not confirmed/i,
    "Votre numéro n'est pas encore vérifié. Touchez « Mot de passe oublié ? » pour recevoir un nouveau code.",
  ],
  [/token has expired or is invalid/i, 'Code incorrect ou expiré. Vérifiez le SMS ou demandez un nouveau code.'],
  [/only request this after/i, 'Un code vient d’être envoyé. Patientez une minute avant d’en demander un autre.'],
  [
    /phone (provider|signups|logins)|phone.*disabled/i,
    'Le service par SMS est indisponible pour le moment. Utilisez une adresse email.',
  ],
  [/sms|hook/i, "Le SMS n'a pas pu être envoyé. Réessayez dans un instant ou utilisez une adresse email."],
  [/user already registered/i, 'Un compte existe déjà avec cette adresse email ou ce numéro.'],
  [/already been registered/i, 'Cette adresse email est déjà utilisée par un autre compte.'],
  [/password should be at least/i, 'Le mot de passe est trop court.'],
  [/rate limit|too many requests/i, 'Trop de tentatives. Patientez quelques minutes avant de réessayer.'],
  [/user is banned|banned/i, 'Ce compte est suspendu. Contactez le support Keyli.'],
  [/same password|different from the old password/i, "Le nouveau mot de passe doit être différent de l'ancien."],
  [/nom de l'agence est obligatoire/i, "Le nom de l'agence est obligatoire pour inscrire une agence."],
  [/database error saving new user/i, "L'inscription n'a pas pu aboutir. Vérifiez les informations saisies."],
  [/failed to fetch|network/i, 'Connexion impossible. Vérifiez votre accès à Internet.'],
  // Double authentification des admins (docs/MODULES/admin.md)
  [/invalid totp code|mfa verification failed/i, 'Code incorrect ou expiré. Saisissez le code affiché maintenant.'],
  [/challenge.*expired|expired.*challenge/i, 'Le délai est dépassé. Saisissez le code affiché maintenant.'],
  [/mfa.*(disabled|not enabled)|enroll is disabled/i, "La double authentification n'est pas activée sur le projet Supabase."],
]

// Codes SQLSTATE levés par nos règles en base (voir docs/DATABASE.md)
const MESSAGES_BASE: Record<string, string> = {
  '42501': 'Cette action ne vous est pas autorisée.',
  '23514': 'Les informations saisies ne respectent pas les règles de Keyli.',
  '23505': 'Cette information existe déjà.',
  '22023': 'Certaines informations saisies sont invalides.',
  // Publication d'annonce (trigger de forfait, docs/DATABASE.md)
  KY001: 'Un abonnement actif est nécessaire pour publier une annonce.',
  KY002: "Votre forfait a atteint son nombre maximal d'annonces.",
  KY003: 'Cette annonce dépasse votre forfait : confirmez le dépassement pour la publier.',
  KY004: 'Votre registre de commerce doit être approuvé avant de publier.',
  KY005: 'Vous avez atteint le nombre maximal d’annonces gratuites du pilote.',
}

// Erreur dont le message, déjà en français, s'affiche tel quel
export function erreurKeyli(message: string): Error {
  return Object.assign(new Error(message), { code: 'KEYLI' })
}

export function messageErreur(erreur: unknown): string {
  const e = (erreur ?? {}) as ErreurSupabase
  const message = e.message ?? ''
  if (e.code === 'KEYLI' && message) return message
  for (const [motif, traduction] of MESSAGES_AUTH) {
    if (motif.test(message)) return traduction
  }
  if (e.code && MESSAGES_BASE[e.code]) {
    // Les règles métier écrivent déjà leur message en français : le garder
    return /[éèàç]/.test(message) ? message : MESSAGES_BASE[e.code]
  }
  return 'Une erreur inattendue est survenue. Réessayez dans un instant.'
}
