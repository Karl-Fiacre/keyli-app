# MODULE : Authentification

Fichiers concernés : `src/pages/Auth.tsx`, `VerifyEmail.tsx`,
`SignupSuccess.tsx`, `src/components/PasswordStrengthIndicator.tsx`,
`src/components/DevLoginPanel.tsx` (dev uniquement — ne jamais l'exposer en
production).

## Mécanisme
Supabase Auth (email **ou numéro mobile ivoirien** + mot de passe, voir
« Inscription par numéro » plus bas). Pas de connexion sociale (Google)
implémentée actuellement — marquée "Should" dans le PRD (7.1), pas construite.

## Flux d'inscription
```
1. Formulaire (email, mot de passe, rôle : user | owner | agency)
2. Indicateur de robustesse du mot de passe affiché en temps réel
3. Compte créé (auth.users) → trigger on_auth_user_created_keyli →
   profiles_keyli (rôle et identité passés dans options.data du signUp :
   role_keyli, first_name, last_name, phone, et nom_agence — obligatoire
   pour une agence — voir DATABASE.md)
4. Email de vérification envoyé (Edge Function send-auth-email)
5. Redirection → SignupSuccess.tsx
6. Lien de vérification → VerifyEmail.tsx → profiles_keyli mis à jour
```

## Règles
- [x] Policies RLS de `profiles_keyli` — faites en Phase 0 (2026-09-28),
      version durcie par rapport au schéma de référence : lecture de son
      propre profil, modification limitée à prénom/nom/téléphone/photo,
      création par trigger uniquement (voir DATABASE.md)
- [x] Email ou numéro vérifié obligatoire avant toute publication d'annonce :
      Supabase Auth n'ouvre aucune session avant la vérification
- [x] Le rôle choisi à l'inscription détermine `profiles_keyli.role_keyli`
      (enum `user_role_keyli`, fixé par le trigger, jamais modifiable par le
      client)
- [ ] Un compte `agency` doit être orienté vers la vérification registre de
      commerce dès l'inscription, pas seulement au moment de publier
- [x] Aucun rôle `admin` n'est attribuable depuis ce formulaire — refusé
      par le trigger d'inscription (testé). Création d'un admin : SQL direct
      uniquement pour l'instant ; un back-office dédié reste à confirmer
      avant de coder un quelconque chemin d'élévation de rôle

## Inscription par numéro mobile (2026-12-12)
Web et mobile, mêmes hooks (`src/partage/hooks/useCompte.ts`).
- **Inscription** : numéro + mot de passe, puis code à 6 chiffres par SMS
  (une seule fois). **Connexion** : email ou numéro + mot de passe, sans SMS.
  **Mot de passe oublié** : code par SMS et nouveau mot de passe ensemble.
- **Après le code, le mot de passe saisi est toujours réécrit**
  (`useVerifierCodeSms`) : Supabase garde celui de la première inscription
  non confirmée ; sans cela, un tiers pourrait réserver un numéro puis entrer
  dans le compte avec son propre mot de passe. Ne pas retirer.
- **Envoi** : Supabase Auth → Send SMS Hook → fonction `envoyer-sms-auth`
  (signature vérifiée, déployée avec `--no-verify-jwt`) → API Orange SMS CI,
  expéditeur « Keyli ». Le code n'est jamais écrit dans les journaux.
- **Secrets** (Supabase, jamais dans le dépôt) : `ORANGE_CLIENT_ID`,
  `ORANGE_CLIENT_SECRET`, `SEND_SMS_HOOK_SECRET` ; `ORANGE_SENDER_NAME`
  facultatif (« Keyli » par défaut).
- **Compte sans email** : adresse à ajouter depuis Mon profil, exigée pour
  payer un forfait, active après le lien de confirmation.
- **Essais locaux** : numéros 07 00 00 00 01 à 03, code 123456
  (`supabase/config.toml`, `auth.sms.test_otp`) — aucun SMS envoyé.
- À prévoir si des envois abusifs apparaissent : CAPTCHA de Supabase Auth.

## Écrans livrés (Sprint 1, 2026-10-23)
Inscription (choix du rôle, nom d'agence, indicateur de robustesse,
mot de passe ≥ 8 caractères), Connexion, VerifierEmail (attente puis
confirmation), MotDePasseOublie + NouveauMotDePasse (réponse identique que
le compte existe ou non), Profil (prénom, nom, téléphone ; nom d'agence
tant que non vérifiée ; badge Vérifié ; avis de suspension). Parcours testés
de bout en bout sur la pile Supabase locale (mail de test Mailpit).
- [ ] **Modèles d'email** encore en anglais (objet « Confirm your email
      address », « Reset your password ») : à traduire dans le Dashboard
      (Authentication → Email Templates) et dans `supabase/config.toml`.
- [ ] **Projet distant** : ajouter l'adresse de l'application aux Redirect
      URLs (Authentication → URL Configuration), sinon les liens de
      confirmation et de réinitialisation ne reviennent pas sur l'app.

## Non couvert ici (à demander si besoin)
- Récupération de mot de passe (flux exact non détaillé dans ce lot)
- Connexion biométrique mobile (React Native, phase 3 du calendrier — voir
  répertoire de fichiers sources, "Sprint 13")
