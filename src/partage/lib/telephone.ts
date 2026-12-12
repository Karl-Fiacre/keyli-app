// Numéros mobiles de Côte d'Ivoire (inscription et connexion par téléphone,
// docs/MODULES/auth.md). La base et la fonction d'envoi refont ce contrôle.

// « 07 00 00 00 00 », « +225 07… », « 00225 07… » → « +2250700000000 » ;
// null si ce n'est pas un mobile ivoirien (préfixes 01, 05, 07)
export function normaliserMobileCI(saisie: string): string | null {
  if (/[^\d\s+().-]/.test(saisie)) return null
  const chiffres = saisie.replace(/\D/g, '').replace(/^00225/, '225')
  const local = chiffres.length === 13 && chiffres.startsWith('225') ? chiffres.slice(3) : chiffres
  return /^(01|05|07)\d{8}$/.test(local) ? `+225${local}` : null
}

// « +2250700000000 » → « +225 07 00 00 00 00 »
export function afficherMobileCI(numero: string): string {
  const m = /^\+225(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(numero)
  return m ? `+225 ${m.slice(1).join(' ')}` : numero
}

export type Identifiant = { email: string } | { telephone: string }

// Champ unique « email ou numéro » de la connexion ; null si illisible
export function lireIdentifiant(saisie: string): Identifiant | null {
  const valeur = saisie.trim()
  if (valeur.includes('@')) return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(valeur) ? { email: valeur } : null
  const telephone = normaliserMobileCI(valeur)
  return telephone ? { telephone } : null
}
