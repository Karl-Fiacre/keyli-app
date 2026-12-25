# Module — Vidéos Keyli (publicités et vidéo de l'accueil)

Demande du porteur (2026-11-06) : animations cinématiques, trois vidéos —
deux publicités (voix off femme, voix off homme) et une vidéo de l'accueil
montrant les atouts (recherche, carte et coordonnées GPS). Choix du
porteur : voix Windows, motion design (interface recréée, pas de captures),
publicités de 30 s et vidéo d'accueil de 45 s sans voix.

## Projet
Dossier `video/` (projet Remotion autonome, hors du build du site, ignoré
par ESLint ; `video/node_modules` et `video/out` non versionnés).

| Fichier | Rôle |
|---|---|
| `src/theme.ts` | Charte (mêmes couleurs que `src/index.css`), polices, courbes |
| `src/elements/Ambiance.tsx` | Fond cinéma (halo qui dérive, vignette, grain), reflet, légende |
| `src/elements/CarteAbidjan.tsx` | Carte schématique d'Abidjan (lagune, littoral, communes, repères de prix) |
| `src/scenes/*.tsx` | Problème, vérification, recherche, carte et GPS, contact et avis, logo |
| `src/Pub.tsx` | Publicité : montage calé sur la durée réelle de chaque phrase de voix off |
| `src/Accueil.tsx` | Vidéo du site (45 s, légendes à l'écran) |
| `scripts/voix.ps1` | Voix off (Windows : Julie pour la femme, Paul pour l'homme), une piste par phrase |
| `scripts/texte-pub.json` | Texte de la voix off (5 phrases) |
| `scripts/musique.py` | Nappe musicale générée par calcul (aucune musique sous droits) |
| `scripts/rendre.mjs` | Rendu des cinq fichiers |
| `scripts/controle.mjs` | Images fixes de contrôle |

Logo et badge : fichiers officiels copiés dans `video/public/` (jamais
redessinés, `docs/LOGO.md`). Biens, prix, prénom et conversation affichés
sont fictifs (démonstration).

## Commandes (dans `video/`)
```bash
npm install
npm run voix          # régénère les voix off après modification du texte
python scripts/musique.py
npm run studio        # aperçu et retouches dans Remotion Studio
npm run render:all    # rendu dans video/out/
```

## Sorties
- `keyli-pub-voix-femme-16x9.mp4`, `keyli-pub-voix-homme-16x9.mp4` (1920 × 1080)
- `keyli-pub-voix-femme-9x16.mp4`, `keyli-pub-voix-homme-9x16.mp4` (1080 × 1920 :
  WhatsApp, TikTok, Reels)
- `keyli-accueil.mp4` (1280 × 720, sans son) → copiée dans `public/videos/`
  avec son image d'attente `keyli-accueil.jpg`, affichée sur l'accueil par
  `src/components/accueil/VideoAtouts.tsx` (lecture muette quand la vidéo
  est visible, pas de préchargement, pas de lecture automatique si
  l'utilisateur limite les animations).

## Grande publicité (2026-12-25)
Demande du porteur du 2026-12-24 : les innovations de Keyli pour la Côte
d'Ivoire, transitions de niveau After Effects, captures impeccables. 53 s,
versions 16:9 et 9:16, musique calculée, sans voix off (les voix Windows
sonnent trop synthétiques pour ce format).

| Fichier (`video/`) | Rôle |
|---|---|
| `src/grande-pub/reperes.json` | Coupes et frappes, partagées par l'image et la musique (120 à la minute : un temps = 15 images) |
| `src/grande-pub/Transitions.tsx` | Passages maison : secousse, trou de serrure, fouet, plongée, volets, cube, fuite de lumière |
| `src/grande-pub/elements.tsx` | Ordinateur, téléphone, morceaux de capture, titres numérotés |
| `src/grande-pub/scenes.tsx`, `GrandePub.tsx` | Dix scènes et montage |
| `scripts/captures-hd.mjs` | Captures du site en ligne : 3840 × 2400 et 1560 × 3376 |
| `scripts/musique-grande-pub.py` | Bande-son calculée (aucun droit d'auteur) |

```bash
node video/scripts/captures-hd.mjs          # captures (un mot en 2e argument filtre)
python video/scripts/musique-grande-pub.py
cd video && node scripts/rendre.mjs GrandePub GrandePubVerticale
```
Changer une coupe : modifier `reperes.json`, puis refaire la musique **et**
le rendu. Règles tenues : le badge est présenté comme le contrôle de
l'annonceur, jamais comme une garantie sur le bien ; attribution Google
lisible sur la carte ; l'annonce réelle d'un particulier est masquée ; la
conversation et l'appel sont recréés (la messagerie demande un compte) ;
mention d'illustration à la fin. Pas d'adresse de site tant que le nom de
domaine n'est pas branché, ni d'Android tant que l'application n'est pas
publique.

## Captures du site (2026-12-19)
25 images JPEG dans `video/public/captures/` (non versionnées, à refaire avec
le script) : `vertical/` 1080 × 1920 et `horizontal/` 1920 × 1080. Visiteur
non connecté, position simulée à Cocody. Dans Remotion :
`staticFile('captures/vertical/01-accueil.jpg')`.
```bash
npm run build && npx vite preview --host 127.0.0.1 --port 5173
node video/scripts/captures.mjs http://localhost:5173 "" vertical
node video/scripts/captures.mjs http://localhost:5173 "" horizontal
```
Les biens affichés sont les annonces d'exemple : le dire dans la publicité
(« images d'illustration »).

## Remplacer la voix
Les voix Windows sont synthétiques. Pour une voix professionnelle
(comédien ou service payant), déposer un fichier par phrase sous le même
nom (`public/voix/femme-s1.wav`…), mettre à jour `src/durees-voix.json`,
puis relancer le rendu : le montage se recale tout seul.

## Points ouverts
- Adresse du site à ajouter sur l'écran final quand keyli.com sera branché
  (aujourd'hui : « Rejoignez le pilote à Abidjan »).
- La vidéo publicitaire « grand format » de fin de projet (après l'app
  mobile) reste prévue.
