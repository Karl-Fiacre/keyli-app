import { useMutation } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import type { DonneesInscription } from '@/partage/lib/validation'
import { normaliserMobileCI, type Identifiant } from '@/partage/lib/telephone'
import { VERSION_CGU } from '@/partage/lib/juridique'
import { plateforme } from '@/plateforme'
import { erreurKeyli } from '@/partage/lib/erreurs'
import type { FournisseurSocial } from '@/partage/lib/connexionSociale'

// Actions de compte (Supabase Auth). Les pages utilisent ces hooks, jamais
// le client Supabase directement (docs/CONVENTIONS.md).

const urlApp = plateforme.urlApp

// Inscription : le rôle et l'identité partent dans les métadonnées ; le
// trigger handle_new_user_keyli crée le profil (admin refusé, nom d'agence
// obligatoire pour une agence — contrôlé aussi en base).
export function useInscription() {
  return useMutation({
    mutationFn: async (d: DonneesInscription) => {
      const metadonnees = {
        role_keyli: d.role,
        first_name: d.prenom,
        last_name: d.nom,
        phone: d.telephone || null,
        nom_agence: d.role === 'agency' ? d.nomAgence : null,
        // Version des CGU acceptée : la base ne l'enregistre que si c'est celle en vigueur
        cgu_version: d.cgu ? VERSION_CGU : null,
      }
      // Numéro mobile : Supabase envoie un code par SMS (Orange), à saisir
      // ensuite (useVerifierCodeSms). Email : lien de confirmation.
      const { data, error } =
        d.moyen === 'telephone'
          ? await supabase.auth.signUp({
              phone: normaliserMobileCI(d.telephone ?? '') ?? '',
              password: d.motDePasse,
              options: { data: metadonnees },
            })
          : await supabase.auth.signUp({
              email: d.email,
              password: d.motDePasse,
              options: { emailRedirectTo: urlApp('/verifier-email'), data: metadonnees },
            })
      if (error) throw error
      return data
    },
  })
}

export function useConnexion() {
  return useMutation({
    mutationFn: async ({ motDePasse, ...qui }: Identifiant & { motDePasse: string }) => {
      const { data, error } = await supabase.auth.signInWithPassword(
        'email' in qui ? { email: qui.email, password: motDePasse } : { phone: qui.telephone, password: motDePasse },
      )
      if (error) throw error
      return data
    },
  })
}

// Code reçu par SMS : ouvre la session, puis enregistre le mot de passe saisi.
// À l'inscription aussi : si le numéro avait déjà servi à une inscription
// jamais confirmée (par soi ou par un tiers), Supabase garde l'ancien mot de
// passe — celui de la personne qui détient le téléphone doit l'emporter.
export function useVerifierCodeSms() {
  return useMutation({
    mutationFn: async ({ telephone, code, motDePasse }: { telephone: string; code: string; motDePasse: string }) => {
      const { error } = await supabase.auth.verifyOtp({ phone: telephone, token: code, type: 'sms' })
      if (error) throw error
      const { error: erreurMotDePasse } = await supabase.auth.updateUser({ password: motDePasse })
      if (erreurMotDePasse && erreurMotDePasse.code !== 'same_password') throw erreurMotDePasse
    },
  })
}

// Nouveau code d'inscription (une fois par minute au plus, limite de Supabase)
export function useRenvoiCodeSms() {
  return useMutation({
    mutationFn: async (telephone: string) => {
      const { error } = await supabase.auth.resend({ type: 'sms', phone: telephone })
      if (error) throw error
    },
  })
}

// Mot de passe oublié d'un compte ouvert avec un numéro : code par SMS.
// Numéro inconnu : même réponse, pour ne pas révéler qui a un compte.
export function useDemandeCodeSms() {
  return useMutation({
    mutationFn: async (telephone: string) => {
      const { error } = await supabase.auth.signInWithOtp({ phone: telephone, options: { shouldCreateUser: false } })
      if (error && error.code !== 'otp_disabled') throw error
    },
  })
}

// Adresse ajoutée à un compte sans email : active après le lien reçu
export function useAjoutEmail() {
  return useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: urlApp('/profil') })
      if (error) throw error
    },
  })
}

// Connexion Google, Apple ou Facebook sur le web : Supabase redirige vers le
// fournisseur puis revient sur le site, où la session est lue dans l'adresse.
// (Le mobile a son propre parcours : apps/mobile/src/services/native/connexionSociale.ts)
export function useConnexionFournisseur() {
  return useMutation({
    mutationFn: async ({ fournisseur, retour }: { fournisseur: FournisseurSocial; retour: string }) => {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: fournisseur,
        options: {
          redirectTo: urlApp(retour),
          scopes: fournisseur === 'facebook' ? 'email public_profile' : undefined,
        },
      })
      if (error) throw error
    },
  })
}

// La déconnexion aboutit toujours sur l'appareil : si le serveur refuse ou
// ne répond pas (compte supprimé ou banni, réseau coupé, jeton expiré), la
// session locale est fermée quand même — sinon la personne resterait
// bloquée dans un compte dont elle ne peut plus sortir.
export function useDeconnexion() {
  return useMutation({
    mutationFn: async () => {
      // Serveur limité à 5 s ; ensuite la session locale est fermée dans tous les cas
      const delai = new Promise<{ error: Error }>((ok) =>
        setTimeout(() => ok({ error: new Error('délai dépassé') }), 5000),
      )
      const { error } = await Promise.race([supabase.auth.signOut().catch((e: Error) => ({ error: e })), delai])
      if (error) await supabase.auth.signOut({ scope: 'local' })
    },
  })
}

// Suppression du compte par son titulaire : tout se fait côté serveur
// (fonction Edge supprimer-compte), puis la session locale est fermée.
export const MOT_CONFIRMATION_SUPPRESSION = 'SUPPRIMER'

export function useSupprimerCompte() {
  return useMutation({
    // codeApple : code à usage unique de « Se connecter avec Apple » (iPhone,
    // compte ouvert avec Apple) pour révoquer l'accès chez Apple
    mutationFn: async ({ confirmation, codeApple }: { confirmation: string; codeApple?: string }) => {
      const { data, error } = await supabase.functions.invoke<{ supprime?: boolean; erreur?: string }>(
        'supprimer-compte',
        { body: { confirmation, codeApple } },
      )
      if (error) {
        // Message métier renvoyé par la fonction (400, 403…)
        const contexte = (error as { context?: Response }).context
        const corps = contexte ? await contexte.json().catch(() => null) : null
        // 401 : session refusée (compte déjà supprimé ou banni) ; « Compte
        // vidé… » : données effacées mais connexion non fermée côté serveur. Dans les deux cas
        // le compte n'est plus utilisable : on ferme la session ici.
        const dejaVide = typeof corps?.erreur === 'string' && corps.erreur.startsWith('Compte vidé')
        if (contexte?.status === 401 || dejaVide) {
          await supabase.auth.signOut({ scope: 'local' })
        }
        // erreurKeyli : le message du serveur s'affiche tel quel (sinon
        // « erreur inattendue » masquerait la vraie cause)
        throw erreurKeyli(corps?.erreur ?? 'La suppression du compte a échoué. Réessayez ou contactez Keyli.')
      }
      if (!data?.supprime) throw erreurKeyli(data?.erreur ?? 'La suppression du compte a échoué.')
      // Le compte n'existe plus : fermeture locale seulement
      await supabase.auth.signOut({ scope: 'local' })
    },
  })
}

export function useRenvoiConfirmation() {
  return useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: urlApp('/verifier-email') },
      })
      if (error) throw error
    },
  })
}

export function useDemandeReinitialisation() {
  return useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: urlApp('/nouveau-mot-de-passe'),
      })
      if (error) throw error
    },
  })
}

export function useNouveauMotDePasse() {
  return useMutation({
    mutationFn: async (motDePasse: string) => {
      const { error } = await supabase.auth.updateUser({ password: motDePasse })
      if (error) throw error
    },
  })
}
