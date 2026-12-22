# MODULE : Mobile React Native (Phase 3)

⚠️ Module trouvé manquant lors d'un rescan — `STRUCTURE_FRONTEND.md`
décrit l'arborescence cible et `.claude/rules/react-native-mobile.md`
donne les conventions de code, mais aucun fichier ne détaillait les
modules natifs, la distribution bêta et la soumission stores. Ne pas
commencer la Phase 3 sans ce fichier.

## Prérequis avant toute ligne de code mobile
- [ ] Phase 2 réellement terminée — aucun bug bloquant connu côté web (voir
      `etat_avancement.md`)
- [x] Logique métier déjà extraite en hooks/services partageables pendant
      la Phase 2 — fait au Sprint 10 (2026-11-08) : `src/partage/`, voir
      `docs/LOGIQUE_PARTAGEE.md`
- [x] IDs d'applications confirmés par le porteur le 2026-11-08 :
      `com.keyli.app` (Android et iOS) — voir STACK.md, irréversible une fois
      publié

## Sprint 13 — socle du projet mobile (2026-11-08)
Périmètre choisi par le porteur : projet Expo et logique partagée,
navigation de base, connexion et inscription, charte visuelle mobile.
- **Projet** : `apps/mobile/`, Expo SDK 58 (React Native 0.88, React 19,
  TypeScript 6), dépendances propres au mobile (`apps/mobile/node_modules`).
  **Node 22.13 ou plus** exigé par React Native 0.88 (Node 20 ne donne qu'un
  avertissement, mais n'est plus pris en charge).
- **Logique partagée** : `metro.config.js` surveille `src/partage` et
  `src/integrations/supabase` du web et résout les alias `@/…` ; le mobile
  fournit `@/integrations/supabase/client` et `@/plateforme`
  (`apps/mobile/src/`). Bibliothèques toujours prises dans
  `apps/mobile/node_modules` (une seule copie de React). Alias de
  `tsconfig.json` ignorés par Metro (`experiments.tsconfigPaths: false`) :
  ils ne servent qu'au contrôle des types.
- **Session** : coffre de l'appareil (`expo-secure-store` : Keychain iOS,
  Keystore Android), valeur découpée en morceaux de 1 800 caractères (limite
  d'environ 2 Ko par entrée) — `src/services/native/stockageSecurise.ts`.
  Renouvellement du jeton au premier plan seulement.
- **Plateforme** : stockage synchrone `expo-sqlite/kv-store` (inclus dans
  Expo Go, à la place de MMKV qui ne l'est pas), identifiants `expo-crypto`,
  liens des emails vers le site (`EXPO_PUBLIC_KEYLI_SITE_URL`).
- **Navigation** (React Navigation 7) : onglets Accueil, Recherche, Messages,
  Profil ; fiche annonce ; parcours de compte en fenêtre (connexion,
  inscription, mot de passe oublié) qui se referme à la connexion ; écran
  d'acceptation des CGU avant le reste si la version acceptée n'est pas
  celle en vigueur (même règle que `PorteCgu` du web). Consultation des
  annonces libre, comme sur le web.
- **Écrans** : mêmes hooks et mêmes schémas que le web (aucune règle
  recopiée). Messages et gestion du profil renvoient vers le site en
  attendant leurs sprints ; la fiche propose « Contacter l'annonceur sur le
  site » (le téléphone de l'annonceur reste privé).
- **Charte** : `src/theme/tokens.ts` (tokens du web convertis), composants de
  base `src/composants/base.tsx`, icône et écran de démarrage navy
  `#1a1f2e` (LOGO.md).
- **Déplacés dans `src/partage`** pour ne rien recopier : `lib/photos.ts`
  (`urlPhoto`, testé) et `lib/roles.ts` (libellés des rôles).
- **CI** : job « Application mobile » (Node 22) — `npm run typecheck` (types
  du mobile et de `src/partage` vus du mobile) et
  `npx expo export --platform android` (assemblage Metro complet).
- **Vérifié** : types, assemblage Android (3,6 Mo), et dans le navigateur
  (`expo start --web`, base en ligne en lecture) : accueil interrogeant
  `rechercher_annonces_keyli`, onglets, recherche, invitation à se connecter,
  validations de connexion et d'inscription. **Validé par le porteur sur son
  téléphone (Expo Go, 2026-11-09)** : connexion réelle, session retrouvée
  après fermeture complète de l'application.

### Lancer l'application sur le téléphone (porteur)
1. Node 22 LTS installé ; `cd apps/mobile`, `npm install` ;
2. `apps/mobile/.env` à partir de `.env.example` (adresse et clé publique
   anon seulement) ;
3. `npx expo start --port 8082`, puis scanner le QR code avec Expo Go
   (Android) ou l'appareil photo (iPhone), téléphone et PC sur le même
   Wi-Fi. Port 8082 : le 8081 par défaut est souvent pris par un autre
   projet (serveur Vite), ce qui bloquait le chargement à 22 %. Premier
   assemblage long (≈ 3 min 30 sous Node 20), puis rapide grâce au cache.
   Si le téléphone ne joint pas le PC : `npx expo start --tunnel`.

## iOS — essais sur iPhone (démarré le 2026-11-10)

Choix du porteur : avancer la partie iOS, qu'il essaie lui-même sur son
iPhone. Le code est commun aux deux plateformes ; ce qui diffère est déjà
traité : clavier (`KeyboardAvoidingView` en `padding`), partage (message et
lien séparés), police des titres (Georgia), carte (Apple Plans, aucune clé),
session dans le Keychain, fenêtres de filtres en feuille (`pageSheet`),
retour par balayage depuis le bord gauche (pile native). Ajouté ce jour :
bord bas protégé dans `Ecran` (barre d'accueil de l'iPhone sur la fiche
annonce et la connexion) ; `app.json` : `buildNumber` et
`usesNonExemptEncryption: false` (l'application n'utilise que le HTTPS
standard — évite la question de conformité à l'export à chaque envoi).

**Essai avec Expo Go (aucun compte Apple payant nécessaire)** : installer
Expo Go depuis l'App Store, lancer `npx expo start --port 8082` dans
`apps/mobile`, scanner le QR code avec l'appareil photo de l'iPhone. iPhone
et PC sur le même Wi-Fi ; au premier lancement, autoriser Node.js dans le
pare-feu Windows (réseaux privés). Si l'iPhone ne joint pas le PC :
`npx expo start --tunnel`. Si Expo Go annonce un SDK incompatible, la
version de l'App Store attend un autre SDK qu'Expo 58 : le signaler avant
toute mise à niveau.

**Liste d'essai sur iPhone** (à cocher par le porteur, retours à noter
ici) :
- [ ] Bienvenue : photos en défilement, texte lisible, encoche / Dynamic
  Island et barre d'accueil non masquées, trois boutons ;
- [ ] Connexion et inscription : clavier qui ne cache pas le champ actif,
  « Se connecter » joignable clavier ouvert ; session retrouvée après
  fermeture complète ;
- [ ] Recherche : panneau Filtres (feuille qui se ferme en glissant vers le
  bas), calendrier du séjour, choix commune puis quartier, tri ;
- [ ] Carte : Apple Plans, pastilles de prix, ouverture d'une annonce
  (nécessite des annonces publiées dans la base) ;
- [ ] Fiche annonce : galerie plein écran, partage (feuille iOS), annonces
  similaires, retour par balayage depuis le bord gauche, bas de page
  au-dessus de la barre d'accueil ;
- [ ] Favoris et alertes : ajout, retrait, ouverture d'une alerte ;
- [ ] Liens vers le site (conditions, messages, profil) : ouverture dans
  Safari.

### iOS — TestFlight avec Codemagic (2026-11-10)
Le porteur a déjà un compte Apple Developer et un compte Codemagic : la
version iOS est compilée sur un Mac de Codemagic (`codemagic.yaml` à la
racine, flux `ios-testflight`, lancement manuel) puis envoyée sur
TestFlight. Étapes : contrôle de la clé publique, `npm ci`, types, numéro de
compilation = compteur Codemagic (`BUILD_NUMBER`, écrit dans `app.json` le
temps de la compilation), `expo prebuild` (projet natif régénéré à chaque
fois, jamais versionné : `apps/mobile/ios/` est ignoré par Git), pods,
signature, IPA, envoi. Aucune clé dans le dépôt.

**Réglages à faire une fois par le porteur** (lui seul saisit les clés) :
1. Apple Developer → Identifiers : identifiant `com.keyli.app` — **fait le
   2026-11-10** (aucune capacité activée ; les notifications push seront
   ajoutées le moment venu, ce qui oblige à régénérer le profil) ;
2. App Store Connect : app « Keyli », iOS, français, UGS `keyli-ios`,
   accès complet — **faite le 2026-11-10** (identifiant Apple 6832900979) ;
3. Clé API App Store Connect : clé d'équipe « Keyli Codemagic » (accès
   Gestionnaire d'apps, créée le 2026-11-10), ajoutée dans Codemagic sous
   le nom général **`apple-app-store-connect`** ; le fichier `.p8` est
   gardé par le porteur (téléchargeable une seule fois). Codemagic ne
   permet pas de renommer une clé ni d'enregistrer deux fois la même ;
   `naellys-app-store-connect` reste pour Naëllys Express et Ivoire Market.
   Attention : un `.p8` de notifications ou de « Connexion avec Apple »
   (Apple Developer → Keys) a le même format mais est refusé (erreur 401) ;
4. Certificat de distribution : **déjà présent** dans Codemagic
   (« NAELLYS Distribution », valable jusqu'au 23/10/2027) ;
5. Apple Developer → Profiles : profil « Keyli App Store » (type App Store,
   ce certificat, expire le 23/10/2027) — **fait le 2026-11-10** ; puis Codemagic → Code signing identities → iOS
   provisioning profiles → Fetch profiles ;
6. Codemagic : application keyli-app ajoutée le 2026-11-10 (dépôt
   autorisé dans l'application GitHub de Codemagic) ; Environment
   variables : groupe **`keyli_mobile`**, variable
   `EXPO_PUBLIC_SUPABASE_ANON_KEY` (clé publique anon, cochée « Secret »,
   valeur saisie par le porteur) ;
7. Lancer le flux « Keyli iOS → TestFlight » (branche `main`). Après le
   traitement par Apple (10 à 30 min), la version apparaît dans TestFlight :
   s'ajouter au groupe de test interne, installer l'app TestFlight sur
   l'iPhone.

Face ID et les notifications push (APNs) ne se testent qu'avec cette
version compilée, pas dans Expo Go. Le test externe (au-delà de l'équipe)
demande une relecture d'Apple : `submit_to_testflight: true` dans
`codemagic.yaml` le moment venu (Sprint 18).

## Sprint 14 — catalogue mobile (2026-11-09)

Périmètre choisi par le porteur : filtres complets, carte native, favoris et
alertes, fiche enrichie. Tout passe par les hooks partagés (aucune requête
propre au mobile).

| Écran / composant | Contenu | Logique partagée utilisée |
|---|---|---|
| `screens/Recherche.tsx` | bouton Filtres (nombre actif), bascule liste / carte, tri, nombre de résultats, pages, alerte | `useRecherche`, `nombreFiltresActifs`, `LIBELLES_TRI`, `TAILLE_PAGE` |
| `composants/PanneauFiltres.tsx` | mêmes filtres que le web, dans un brouillon appliqué par « Afficher » (une seule recherche) ; une arrivée sans départ ne filtre pas | `useCommunes`, `useQuartiers`, `useAvantages` |
| `composants/CalendrierSejour.tsx` | arrivée puis départ, jours passés grisés | `grilleMois`, `choisirJourSejour`, `ajouterMois` (`sejour.ts`) |
| `composants/CarteAnnonces.tsx` | `react-native-maps`, pastille de prix (navy si vérifiée), annonces voisines réunies en « 17 annonces » (`regrouperPoints`, partagé avec le web), aperçu de l'annonce touchée, zoom limité à 16 | `usePositionsAnnonces` (positions approximatives) |
| `composants/CarteAnnonces.web.tsx` | message à la place de la carte dans l'aperçu navigateur | — |
| `composants/BoutonAlerte.tsx` | créer, réactiver, « alerte active » ; sans compte → connexion | `etatBoutonAlerte`, `useCreerAlerte`, `useBasculerAlerte`, `useMesAlertes` |
| `screens/FicheAnnonce.tsx` | galerie plein écran (`GaleriePleinEcran`), badge officiel, favori, partage, annonces similaires | `useAnnoncesSimilaires`, `useVueAnnonce` |
| `screens/Favoris.tsx`, `screens/Alertes.tsx` | depuis le profil ; « Voir les annonces » ouvre la recherche filtrée | `useMesFavoris`, `libelleAlerte`, `filtresDepuisAlerte` |
| `composants/BadgeVerifie.tsx` | badge officiel (`react-native-svg`) — jamais décoratif | — |

Provenance des visites (`interactions_keyli.source`) : liste et favoris →
`search`, carte → `map`, annonces similaires → `recommandation`, lien
partagé → `lien_direct`.

**Vérifié** : types, assemblage Android (3,9 Mo), panneau de filtres,
calendrier, commune → quartiers, bascule carte (aperçu navigateur, sans
erreur). La base en ligne n'a encore aucune annonce publiée : cartes
d'annonces, fiche enrichie et carte native sont à essayer sur le téléphone
dès qu'il y a des annonces.

**Carte hors Expo Go** : Expo Go fournit sa propre clé Google Maps sur
Android. Une version installable (Sprint 18) demandera une clé « Keyli –
Android » restreinte au paquet `com.keyli.app` et au SDK Maps Android, posée
dans `app.json` (`android.config.googleMaps.apiKey`) — à créer par le
porteur dans le projet Google Cloud « Nguessan-IT ». iOS utilise Apple Plans
(aucune clé).

**Formats de date** : `formatJourCourt` et les noms de mois passent par
`toLocaleDateString('fr-FR')` ; à contrôler sur le téléphone (Hermes).

### Écran de bienvenue (2026-11-09, demande du porteur)
Premier écran d'un visiteur non connecté (`screens/Bienvenue.tsx`) :
trois photos de logements en défilement (`composants/DefilementPhotos.tsx` :
fondu enchaîné toutes les 6 s, zoom lent de 96 % vers l'image entière, voile navy pour la lisibilité,
repères turquoise au-dessus du texte ; zoom coupé si le téléphone demande de
réduire les animations), logo blanc, promesse du site (« Le
logement de confiance, vérifié avant vous. »), badge officiel avec la
garantie, boutons « Créer un compte » et « Se connecter ». La consultation
restant libre comme sur le web, « Découvrir les annonces sans compte » ouvre
l'application. Navigation : l'écran disparaît dès la connexion (écrans
conditionnels de la pile) et revient après une déconnexion ; le parcours de
compte se referme quand la session change (`navigationKey`). Nouveaux
jetons : `texteClair`, `bordureClaire` (blanc à 80 % et 20 % sur le navy) ;
variantes de bouton `clair` et `contour`.

Photos (choisies par le porteur le 2026-11-09, remplaçant l'illustration
vectorielle d'origine) : `assets/bienvenue-1.jpg` à `-3.jpg` dans leur format
d'origine (1200×1200, 1200×1200, 1200×675), 165 à 235 Ko chacune, sous
**licence Unsplash** (usage commercial gratuit, sans attribution
obligatoire — crédits conservés ici par correction) :
1. villa tropicale à l'heure bleue — Jusuf Bachtiar,
   unsplash.com/photos/nyceoSzBZxk ;
2. duplex éclairé de nuit — Naksha Banwao, unsplash.com/photos/3ddHcjHmiGw ;
3. maison à toit-jardin — Hardik Panchal, unsplash.com/photos/gto28gGSTcY.
Depuis le 2026-11-11 (porteur : « je veux qu'on voie l'intégralité des
images »), puis réglage final le même jour (porteur : photos entières
« trop petites », souhait d'une image de fond avec les mêmes animations) :
les photos sont en **fond plein écran**, derrière le logo et le texte, avec
un zoom à mi-chemin (`ZOOM = 0.5` dans `DefilementPhotos.tsx`) entre « photo
entière » (0) et « écran rempli » (1), centrées vers 40 % de la hauteur, et
un dégradé navy (react-native-svg) léger en haut, sombre en bas pour le
texte. Les dimensions des fichiers sont écrites dans le composant (à mettre
à jour si une photo change). La mention « Abidjan · Côte d'Ivoire » a été retirée à la demande
du porteur (2026-11-10). À remplacer par des photos de biens réels d'Abidjan
dès que Keyli en dispose (droits d'usage écrits du propriétaire ou du photographe).

## Sprint 15 — publication d'annonce mobile (2026-11-11)
Un propriétaire ou une agence publie une annonce complète depuis le
téléphone : **Profil → « Publier une annonce »** (bouton visible pour ces deux
rôles seulement), écran `PublierAnnonce`.

- **Mêmes règles que le web** : schéma `schemaAnnonce`, état du forfait
  `useEtatPublication` (compteur, dépassement, blocage — calculés par la
  base), accord explicite du dépassement, publication atomique
  `usePublierAnnonce` → `publier_annonce_keyli` (qui refait tous les
  contrôles). Rien n'est recalculé sur le téléphone.
- **Photos (nouveau)** : « Prendre une photo » (caméra) ou « Galerie »
  (sélection multiple), 1 à 10, la première est la principale (« ← » pour
  avancer, « × » pour retirer). Au moment de publier : réduction à 2 000 px
  et JPEG 85 % (`expo-image-manipulator`), puis envoi direct à Cloudinary
  avec la signature de l'Edge Function `cloudinary-signature`, deux envois
  à la fois, barre d'avancement. Service : `src/services/native/photos.ts`.
- **Emplacement** : toucher la carte ou glisser le repère
  (`react-native-maps`), ou « Utiliser ma position » (`expo-location`,
  permission pendant l'utilisation seulement). Position exacte jamais
  montrée aux visiteurs. Aperçu navigateur : position de l'appareil
  seulement (`SelecteurPosition.web.tsx`).
- **Partagé avec le web** (`src/partage/lib/photos.ts`, testé) : limites
  (`MAX_PHOTOS`, `COTE_MAX`, `QUALITE_JPEG`, `TAILLE_MAX_OCTETS`),
  `dimensionsReduites`, `champsEnvoi`, `lireReponseEnvoi` ; signature :
  `demanderSignaturesPhotos` (`useAnnonces.ts`). Le web
  (`src/lib/cloudinary.ts`) utilise les mêmes fonctions.
- **Modules ajoutés** (inclus dans Expo Go) : `expo-image-picker`,
  `expo-image-manipulator`, `expo-location`. Textes d'autorisation iOS et
  Android en français dans `app.json` (obligatoires : sans eux, iOS ferme
  l'application à l'ouverture de la caméra).
- **Reste sur le site** : types de chambres d'un hôtel ou d'une auberge,
  modification et archivage d'une annonce (« Mes annonces »).

### Essai sur iPhone (porteur)
Avec un compte propriétaire ou agence ayant un forfait actif : Profil →
Publier une annonce → photo prise avec la caméra + une de la galerie →
« Utiliser ma position » → Publier → « Voir mon annonce ». Vérifier aussi le
refus d'accès à la caméra (message clair) et l'annonce sur le site.

## Sprint 16 — vérification documentaire et verrou biométrique (2026-11-11)
**Documents** — Profil → « Faire vérifier mon compte » (propriétaire,
agence), écran `Verification` : mêmes pièces que le web
(`PIECES_COMPTE` partagé : extrait de naissance + certificat de résidence
pour un propriétaire, registre pour une agence), puis l'ACD de chaque bien
non archivé (propriétaire). Pour chaque pièce : statut du dernier envoi,
motif d'un refus, et envoi par **Photographier** (caméra), **Galerie** ou
**PDF** (`expo-document-picker`), avec aperçu à confirmer. Photo réduite à
2 400 px, JPEG 88 % (lisible, loin des 5 Mo). Envoi par le hook partagé
`useEnvoyerDocument` (même bucket privé, même ligne `pending`), qui accepte
désormais un `FichierDocument` (format, taille, données) au lieu d'un
`File` ; contrôles et chemin partagés et testés
(`src/partage/lib/documents.ts`). **Le contrôle humain reste
systématique** : rien n'est approuvé automatiquement.

Pas de recadrage forcé : sur iPhone, l'éditeur du sélecteur n'offre qu'un
cadre carré, qui couperait la pièce. Un vrai scanner de document (détection
des bords) demanderait un module natif hors Expo Go — à reconsidérer si
l'équipe reçoit trop de photos illisibles.

**Verrou biométrique** (choix du porteur, 2026-11-11 : verrou à
l'ouverture) — Profil → « Verrouiller Keyli avec Face ID » (ou Touch ID /
empreinte, selon le téléphone ; case absente si rien n'est enregistré).
Activer demande une identification réussie. Ensuite l'application demande
la biométrie à l'ouverture et après 2 minutes en arrière-plan
(`VerrouBiometrique.tsx`) ; le code du téléphone est accepté en secours ;
« Se connecter avec le mot de passe » ferme la session. **Aucun mot de passe
n'est conservé** : la session reste dans le coffre du téléphone comme avant.
Le réglage est propre au téléphone et retiré à la déconnexion.
`expo-local-authentication` ; texte Face ID en français dans `app.json`.
Face ID ne fonctionne pas dans Expo Go sur iPhone : essai dans la version
TestFlight.

### Essai sur iPhone (porteur, version TestFlight)
1. Profil → Faire vérifier mon compte → Photographier une pièce → Envoyer :
   statut « En cours d'examen » ; le document apparaît dans
   `/admin/verifications` sur le site.
2. Refuser ce document depuis le site avec un motif : le motif s'affiche sur
   le téléphone et l'envoi est de nouveau proposé.
3. Profil → cocher « Verrouiller Keyli avec Face ID » → fermer complètement
   l'app puis la rouvrir : Face ID est demandé. Tester aussi l'échec puis
   « Se connecter avec le mot de passe ».

## Sprint 17 — abonnement et notifications push (2026-11-12)
**Abonnement** (choix du porteur, 2026-11-11 : « Android paie, iPhone
affiche ») — Profil → « Mon abonnement » (propriétaire, agence), écran
`Abonnement`, mêmes hooks que le web (`useAbonnement`) :
- forfait actif et échéance, forfait expiré, paiement refusé dans les
  7 derniers jours (motif), dépassements à régler ;
- **Android** : liste des forfaits, confirmation d'un changement en cours
  d'abonnement, paiement Paystack ouvert dans le navigateur intégré
  (`expo-web-browser`) ; au retour dans l'application,
  `verify-paystack-payment` confirme le paiement et l'écran se met à jour.
  Le montant est toujours fixé par la base ;
- **iPhone** : affichage seul, ni bouton de paiement ni lien d'achat (règle
  App Store 3.1.1). L'application n'indique pas où payer.

**Mise à jour du 2026-11-20 (décision du porteur)** : le paiement Paystack
est retiré de l'application Android aussi. Les règles de paiement de Google
Play imposent Google Play Billing pour un service numérique utilisé dans
l'app (droit de publier des annonces). L'écran Abonnement est désormais en
lecture seule sur les deux plateformes ; les forfaits se paient sur le
site. L'application n'indique pas où payer.

**Notifications push** (choix du porteur : envoi direct par Apple et
Google) — mêmes événements que les emails (réservations, visites, documents
et vérification, compte, abonnement et paiement, alertes, retours), plus
chaque nouveau message (immédiat, regroupé par conversation, écarté s'il est
lu entre-temps). Base : `appareils_push_keyli`, file
`pushs_sortants_keyli`, tâche `keyli-envoi-pushs` (`docs/DATABASE.md`).
Edge Function `envoyer-pushs` : APNs (jeton ES256 signé avec la clé .p8,
serveur de production ou de test selon l'appareil) et FCM HTTP v1 (jeton
OAuth signé avec le compte de service) ; jetons refusés (APNs 410 /
BadDeviceToken, FCM UNREGISTERED) retirés ; données jointes : categorie,
type, property_id, expediteur_id. Un compte connecté sur plusieurs
téléphones est notifié sur tous.
Mobile : `services/native/notifications.ts` (autorisation, canal Android
« keyli », jeton `getDevicePushTokenAsync`, retrait à la déconnexion),
`composants/NotificationsPush.tsx` (enregistrement à la connexion ; toucher
une notification ouvre Messages, Vérification, Abonnement, l'annonce d'une
alerte, Donner mon avis (réponse à un retour, depuis le Sprint 18) ou le
Profil — règle partagée et testée `src/partage/lib/push.ts`).
Expo Go ne reçoit pas ces push : essai dans la version TestFlight.

### À faire par le porteur (dans cet ordre)
1. Apple Developer → Identifiers → `com.keyli.app` : cocher **Push
   Notifications** ; régénérer le profil « Keyli App Store », puis
   « Fetch » dans Codemagic.
2. Apple Developer → Keys : créer une clé **APNs** (.p8, téléchargeable une
   seule fois) ; noter son Key ID.
3. Firebase : créer le projet, ajouter l'application Android
   `com.keyli.app`, télécharger `google-services.json` (à placer dans
   `apps/mobile/`, puis `"googleServicesFile": "./google-services.json"`
   dans `app.json` → `android`) ; Paramètres → Comptes de service :
   générer une clé privée (JSON).
4. Poser les secrets des Edge Functions : `APNS_KEY_ID`, `APNS_TEAM_ID`
   (3LVBSNH8Z6), `APNS_CLE_PRIVEE` (contenu du .p8), `APNS_BUNDLE_ID`
   (com.keyli.app), `FCM_COMPTE_SERVICE` (JSON du compte de service,
   **encodé en base64** depuis PowerShell, qui retire sinon les guillemets :
   `$b=[Convert]::ToBase64String([IO.File]::ReadAllBytes('…ichier.json'))`
   puis `npx supabase secrets set FCM_COMPTE_SERVICE=$b`).

Fait le 2026-11-12 : Push Notifications activé sur `com.keyli.app`, clé
APNs `Keyli APNs` créée, profil « Keyli App Store » régénéré
(`keyli_app_store_push` dans Codemagic), secrets APNs posés, migration et
fonction déployées ; projet Firebase `keyli-48de1` (compte nguessan-it),
`google-services.json` versionné dans `apps/mobile/` (configuration
publique du client, pas un secret).
5. `npx supabase db push --linked` puis
   `npx supabase functions deploy envoyer-pushs`.

### Essai (porteur, version TestFlight)
1. Se connecter : iOS demande l'autorisation des notifications → Autoriser.
2. Depuis un autre compte sur le site, envoyer un message : notification
   « Nouveau message de … » en moins d'une minute ; la toucher ouvre
   Messages.
3. Refuser un document depuis `/admin/verifications` : la notification
   ouvre Vérification.
4. Se déconnecter puis renvoyer un message : plus de notification.
5. Profil → Mon abonnement : forfait et échéance, aucun bouton de paiement.

## Retours du porteur sur la bêta (2026-11-13)

- **Accueil** : en-tête fixe (logo à gauche, bouton « Rechercher un
  logement » à droite), titre et présentation défilent avec le catalogue.
- **Carte** (`CarteAnnonces.tsx`) : pastilles de prix vues de loin ; en
  dessous de `ZOOM_APERCU` (0,08° de hauteur de carte, environ l'échelle
  d'une commune), chaque annonce s'affiche en aperçu photo avec son prix.
  Android : le marqueur se redessine 1,5 s (chargement de la photo) puis se
  fige (`tracksViewChanges`). Non visible dans l'aperçu navigateur
  (react-native-maps n'existe que sur téléphone) : à essayer sur le
  téléphone.
- **Photos** : correction automatique à l'affichage (`docs/MODULES/photos.md`).
- **Messagerie** : contact de l'annonceur et conversations dans
  l'application (`docs/MODULES/messagerie.md`).
- **Recherche « Autour de moi »** (2026-11-14) : `FiltreAutour.tsx` sous le
  titre de la recherche, rayons 1/3/5/10 km, distance arrondie sur les
  cartes d'annonce, cercle du rayon sur la carte
  (`docs/MODULES/geolocalisation.md`).
- **Barre d'onglets aux couleurs Keyli en relief** (essai, 2026-11-14) :
  `BarreOnglets.tsx`, fond bleu nuit, onglet actif dans une bulle turquoise
  surélevée. Retour à l'ancienne barre : `STYLE_BARRE = 'classique'`.

## Sprint 19 — réservation de séjours sur mobile, type Booking (2026-11-18)

Demande du porteur : l'application mobile doit permettre, comme le web et
à l'image de Booking, de réserver un hôtel, une auberge, une résidence
meublée ou un logement « séjour court » par dates d'arrivée et de départ,
et de suivre ses réservations. Jusqu'ici le mobile cherchait par dates
mais renvoyait vers la messagerie pour réserver. Règles inchangées
(`docs/MODULES/reservations.md`) : demande acceptée ou refusée par l'hôte,
**sans paiement en ligne** ; prix, total et disponibilités calculés par la
base. Aucune migration : tout passe par `src/partage/hooks/useReservations.ts`.

Périmètre :
- [x] Fiche : carte de réservation pour les séjours courts — type de
      chambre (hôtel, auberge), calendrier avec nuits complètes barrées,
      voyageurs, chambres, devis de la base, message à l'hôte, « Demander à
      réserver » (`ReservationSejour.tsx` mobile).
- [x] Dates et voyageurs de la recherche transmis à la fiche (liste et
      carte).
- [x] Écran **Réservations** : « Mes séjours » (tout compte) et « Demandes
      reçues » (propriétaires, agences) ; à venir puis historique ;
      accepter, refuser (motif facultatif), annuler (motif obligatoire pour
      l'hôte), écrire à l'hôte ou au voyageur.
- [x] Profil → « Mes réservations » ; notification `reservation_*`
      touchée → écran Réservations (au lieu de Messages).
- [x] Règle de blocage des jours du calendrier (arrivée sur une nuit
      complète, départ au-delà de la première nuit complète) déplacée dans
      `src/partage/lib/sejour.ts`, testée, utilisée par le web et le mobile.

Hors périmètre (reste sur le site) : ajout et modification des types de
chambres d'un hôtel (`GestionChambres` ; leur disponibilité et les dates
prises se gèrent sur mobile depuis le 2026-12-22, `disponibilite.md`), paiement en ligne des séjours.

Ensuite : textes de la fiche Google Play (« Réserver un séjour »),
nouvelles compilations iOS et Android.

## Écran de démarrage animé (2026-11-19)

- Natif : plugin `expo-splash-screen` (app.json) — fond `#1a1f2e`,
  `logo-blanc.png` à 200 de large. Il reste affiché
  (`preventAutoHideAsync`) jusqu'à l'affichage de l'écran animé.
- Animé : `src/composants/EcranDemarrage.tsx`, monté au-dessus de la
  navigation dans `App.tsx`. Même fond et même logo au même endroit
  (passage invisible), logo qui « respire », deux halos turquoise,
  accroche « L'immobilier de confiance / en Côte d'Ivoire », barre de
  progression. Durée minimale 1,7 s, puis sortie (logo qui s'avance +
  fondu) dès que la session est lue (`useSession().chargement`).
- « Réduire les animations » du téléphone : pas de boucle, fondu court.
- Changement natif : nécessite une nouvelle compilation (Codemagic), pas
  visible dans Expo Go tel quel pour la partie native.

## Modules natifs requis
| Besoin | Module / API | Notes |
|---|---|---|
| Vérification documentaire (scan pièce) | Caméra native + recadrage | Réutilise la même logique de validation que `validate-property-image` côté serveur |
| Connexion rapide | Face ID (iOS) / Empreinte (Android) | Remplace uniquement la saisie du mot de passe à la connexion — ne remplace jamais la vérification documentaire admin (voir MODULES/verification.md) |
| Notifications push | APNs (iOS) / FCM (Android) — `expo-notifications`, fait au Sprint 17 | Nouveau message, statut de vérification, expiration d'abonnement — mêmes événements que les notifications email existantes, canal différent |
| Alertes de proximité | Géolocalisation en arrière-plan | Dépend de PostGIS déjà tranché (voir DATABASE.md) — nécessite une permission de localisation continue, à documenter clairement dans le flux de consentement iOS/Android |
| Mode hors-ligne | Cache local des annonces consultées | Pas de mécanisme de synchronisation différée prévu en v1 — lecture seule hors-ligne, pas d'écriture en attente de reconnexion |

## Ce qui est partagé avec le web — ne jamais réécrire
`src/partage/` (hooks de données, règles, validation, formats) et
`src/integrations/supabase/types.ts` ; le mobile fournit seulement
`@/integrations/supabase/client` et `@/plateforme` (voir
docs/LOGIQUE_PARTAGEE.md et .claude/rules/react-native-mobile.md). Si une
règle métier semble devoir différer entre web et mobile, le signaler avant
de coder une version mobile-only — la divergence silencieuse entre les deux
plateformes est le risque principal identifié pour cette phase.

## Distribution bêta (Sprint 18)
```
iOS     → TestFlight, 10-15 testeurs, invitation par email
Android → Play Console, piste de test interne, lien d'opt-in
```
Durée cible : une semaine minimum avant de passer aux corrections
pré-soumission — ne pas raccourcir pour gagner du temps, les retours de
testeurs réels sont la seule validation avant que les deux stores entrent
dans la boucle (délai de review hors de notre contrôle une fois soumis).

Choix du porteur (2026-11-12) : **lien public TestFlight** (groupe externe,
relecture bêta d'Apple) ; compte Google Play Console existant.

**Dans l'application** — Profil → « Donner mon avis » (écran `Retours`) :
même formulaire, même validation (`schemaRetour`) et mêmes hooks que le web
(`useRetours`) ; les retours arrivent dans `/admin/retours` et la réponse
de l'équipe s'affiche dans l'app (notification push → cet écran). La
version de l'application et du téléphone est ajoutée au message
(`messageAvecContexte`, `src/partage/lib/retours.ts`, 3 tests) pour situer
un problème. Module `expo-application`.

**Compilation Android** — flux Codemagic `android-play-interne`
(`codemagic.yaml`, lancement manuel, Mac M2 de l'offre gratuite) :
`expo prebuild`, signature par la clé d'envoi `keyli_upload`
(`apps/mobile/scripts/signature-android.js`, qui fixe aussi le
`versionCode` : dernier numéro publié + 1), `gradlew bundleRelease`, envoi
de l'AAB sur la piste **test interne** en brouillon.

### À faire par le porteur — Android
1. Play Console → Créer une application : nom « Keyli », français,
   application, gratuite ; accepter les déclarations.
2. Codemagic → Code signing identities → **Android keystores** →
   « Generate keystore » : nom de référence **`keyli_upload`**. Puis
   télécharger ce keystore et le garder en lieu sûr (sa perte bloque les
   mises à jour, sauf réinitialisation par Google).
3. Google Cloud (projet relié à la Play Console) : compte de service avec
   une clé JSON ; Play Console → Utilisateurs et autorisations → inviter
   l'adresse du compte de service, droits « Publier dans les pistes de
   test ». Codemagic → application keyli-app → Environment variables (les
   variables globales sont réservées aux équipes) : groupe **`keyli_google_play`**,
   variable `GCLOUD_SERVICE_ACCOUNT_CREDENTIALS` (contenu du JSON, secrète).
4. Lancer « Keyli Android → Google Play (test interne) ». **Première
   fois** : l'envoi à Google échoue (Google exige un premier envoi manuel) ;
   télécharger l'AAB depuis Codemagic et l'envoyer dans Play Console → Test
   interne → Créer une version.
5. Test interne → Testeurs : liste d'emails (comptes Google des testeurs),
   puis partager le lien d'inscription.
6. Les compilations suivantes arrivent en brouillon dans le test interne :
   « Vérifier la version » puis « Déployer ».

### À faire — iPhone (lien public TestFlight)
1. App Store Connect → Keyli → TestFlight → Informations de test :
   description de la bêta, email de contact, ce qu'il faut tester.
2. Groupe externe « Bêta Keyli », ajouter la compilation, envoyer à la
   relecture bêta d'Apple (souvent sous 24 h), puis activer le **lien
   public** (limite de testeurs réglable, 15 par exemple).
3. Partager le lien (WhatsApp, email). Les testeurs installent TestFlight
   puis Keyli.

## Compilation iPhone et module d'appels (2026-12-19)
`plugins/importAgoraIos.js` corrige, au moment de `expo prebuild`, un import
de `react-native-agora` 4.6.4 incompatible avec React Native 0.88 précompilé
(`"RCTBridge.h"` → `<React/RCTBridge.h>`). À retirer quand Agora publiera une
version corrigée.

### Android : pas de partage d'écran (2026-12-20)
`plugins/sansPartageEcranAndroid.js` exclut le module `full-screen-sharing`
d'Agora : il ajoutait `FOREGROUND_SERVICE_MEDIA_PROJECTION`, qui a bloqué la
version 15 (1.2.0) sur Google Play. Ne jamais déclarer un usage de partage
d'écran. `scripts/verifier-autorisations-android.sh` contrôle le manifeste
final, sur GitHub et dans Codemagic avant la compilation.

## Annonce des mises à jour (2026-12-19, version 1.2.0)
- À l'ouverture (puis au retour dans l'application, toutes les 6 h au plus) :
  fenêtre « Mise à jour disponible » si une version plus récente est publiée ;
  « Plus tard » la masque 24 h. Profil : « Rechercher une mise à jour »
  (`composants/MiseAJour.tsx`, `services/native/miseAJour.ts`).
- **iPhone** : automatique, version lue sur l'App Store (Apple peut mettre
  quelques heures à l'actualiser après une publication).
- **Android** : une fois la version **disponible sur Google Play** (pas
  avant), mettre son numéro dans `public/version-android.json`, puis
  `npm run deploy`.
- Chaque publication doit augmenter `version` (`app.json`, `package.json`,
  `package-lock.json`) : Apple refuse un numéro déjà publié, et l'annonce
  compare ce numéro, pas celui de la compilation.
- Les versions 1.1.0 et antérieures n'ont pas cette fenêtre.

## Soumission stores (Sprint 20)
- [ ] Icônes déjà prêtes (`keyli_brand_assets/keyli_app_icon_1024.png` pour
      iOS, `keyli_app_icon_adaptive_foreground_432.png` + fond navy pour
      l'icône adaptative Android) — voir LOGO.md
- [ ] Vérifier les guidelines Apple (App Store Review Guidelines) et Google
      (Play Console policies) avant la soumission, pas après un premier
      rejet — en particulier sur la géolocalisation en arrière-plan et
      l'authentification biométrique, deux points fréquemment scrutés
- [ ] ⚠️ Délai de review hors de notre contrôle (quelques jours à plusieurs
      semaines, risque de rejet nécessitant une resoumission) — voir
      calendrier.md, Sprint 20, "Point de vigilance calendaire"
- [ ] Aucune clé secrète dans le bundle mobile livré aux stores — mêmes
      règles que le web (STACK.md)

## Non couvert ici — à trancher avant le code
- [ ] Stratégie de mise à jour forcée (version mobile obsolète qui ne peut
      plus appeler l'API) — non définie
- [ ] Gestion des notifications push quand l'utilisateur a plusieurs
      appareils — non définie
