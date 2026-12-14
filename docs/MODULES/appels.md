# Module — Appels audio (Agora)

Décision du porteur (2026-12-13) : appels **audio** entre utilisateurs, par
Agora. La messagerie écrite reste celle de Keyli (`messages_keyli`), Agora
ne sert qu'au son.

## Parcours

1. Dans une conversation, « Appeler » (web : en-tête du fil ; mobile : icône
   téléphone dans l'en-tête).
2. L'Edge Function `appel-agora` (action `lancer`) appelle
   `lancer_appel_keyli` avec la session de la personne (la base vérifie
   tout), puis fait sonner l'appelé : push immédiat APNs/FCM (canal Android
   `appels`, durée de vie 45 s), et rend à l'appelant son accès Agora
   (`appId`, `canal`, `uid` 1, jeton valable 2 h).
3. L'appelé voit l'appel entrant par le temps réel (`appels_keyli`) :
   carte « Répondre / Refuser » sur le web, plein écran sur mobile. Toucher
   la notification ouvre l'application sur la messagerie, l'écran d'appel se
   pose par-dessus.
4. Répondre : `repondre_appel_keyli(true)` puis `appel-agora` (action
   `jeton`, `uid` 2). Refuser : `repondre_appel_keyli(false)`.
5. Raccrocher : `terminer_appel_keyli` (annulé si l'appelant raccroche pendant
   la sonnerie, refusé si c'est l'appelé). Si l'autre quitte le canal sans
   raccrocher (réseau, onglet fermé), l'appel est clos de l'autre côté.

## Règles (en base, `supabase/migrations/20261213120000_appels_keyli.sql`)

- Conversation existante entre les deux pour le même bien (ou conversation
  directe), aucun blocage, comptes actifs et non supprimés.
- 20 appels par heure par personne, un seul appel actif à la fois.
- Sonnerie 45 s puis `manque` ; un appel `en_cours` est clos après 2 h.
- Gratuit (PRD 11.3), aucun enregistrement : la table garde la trace, jamais
  le son.

## Fichiers

| Rôle | Fichier |
|---|---|
| Table, fonctions, RLS | `supabase/migrations/20261213120000_appels_keyli.sql` |
| Tests pgTAP (18) | `supabase/tests/appels_keyli.test.sql` |
| Jeton Agora + sonnerie | `supabase/functions/appel-agora/index.ts` |
| Envoi APNs/FCM commun | `supabase/functions/_shared/push.ts` |
| Hooks communs | `src/partage/hooks/useAppels.ts` |
| Règles d'affichage (+ test) | `src/partage/lib/appels.ts` |
| Web : son | `src/lib/audioAgora.ts` (`agora-rtc-sdk-ng`, chargé au 1er appel) |
| Web : écrans | `src/components/appels/FournisseurAppels.tsx`, `src/components/messagerie/BoutonAppel.tsx` |
| Mobile : son | `apps/mobile/src/services/native/audioAgora.ts` (`react-native-agora`) |
| Mobile : écrans | `apps/mobile/src/composants/FournisseurAppels.tsx` |

## Mise en service

- Console Agora : projet en mode sécurisé (**App Certificate activé**).
- Secrets Supabase (posés par le porteur, jamais dans le code ni le chat) :
  `AGORA_APP_ID`, `AGORA_APP_CERTIFICATE`.
- Migration distante, puis déploiement de `appel-agora` et du nouvel
  `envoyer-pushs` (même code d'envoi, extrait dans `_shared/push.ts`).
- Web : `public/_headers` autorise le micro (`microphone=(self)`) et les
  serveurs Agora (`*.agora.io`, `*.sd-rtn.com`) — `npm run deploy`.
- Mobile : nouvelle compilation (module natif, micro autorisé, audio en
  arrière-plan sur iPhone).

## Limites connues

- Pas d'écran d'appel natif du téléphone (CallKit / ConnectionService) :
  quand l'application est fermée, l'appel arrive comme une notification avec
  sonnerie ; il faut la toucher pour répondre.
- Dans Expo Go, les appels ne fonctionnent pas (module natif) : un message
  l'explique, et l'autre personne n'est pas dérangée.
- Un appel manqué n'apparaît pas encore dans la cloche de notifications.
