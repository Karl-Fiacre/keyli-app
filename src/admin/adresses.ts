// Adresses du site public et de la console d'administration
// (docs/MODULES/admin.md, « Console séparée »).
//
// - VITE_URL_ADMIN (lu par le site public) : adresse de la console, par ex.
//   https://keyli-admin.pages.dev puis https://admin.keyli.com. Vide : le
//   site public garde son propre /admin (transition sans coupure). Renseignée :
//   /admin renvoie vers la console et le code d'administration n'est plus
//   livré avec le site public.
// - VITE_URL_SITE (lu par la console) : adresse du site public, pour les
//   liens vers une annonce ou le mot de passe oublié.

const sansBarreFinale = (url: string) => url.replace(/\/+$/, '')

export const URL_CONSOLE_ADMIN = sansBarreFinale(import.meta.env.VITE_URL_ADMIN ?? '')

export const URL_SITE_PUBLIC = sansBarreFinale(import.meta.env.VITE_URL_SITE || 'https://keyli-2gc.pages.dev')
