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

## Publicité « La recherche » (2026-12-25)
Demande du porteur : une autre publicité sur le modèle de sa vidéo SGE PME
(même récit en huit scènes, mêmes durées, mêmes passages), aux couleurs de
Keyli. 75 s, 16:9 et 9:16, musique calculée, **sans voix pour l'instant** :
la place des deux voix (homme grave, femme douce) est prévue.

| Temps | À l'image | Texte à lire |
|---|---|---|
| 0 à 7 s | Carnet, reçus de visite et messages s'accumulent, puis sont aspirés dans le logo | « Des numéros dans un carnet. Des photos sur WhatsApp. Des visites pour rien. Et votre maison, elle est où ? » |
| 7 à 14 s | Le logo s'ouvre sur l'accueil, puis la recherche | « Voici Keyli. Toute votre recherche, sur un seul écran. Pensée ici, en Côte d'Ivoire. » |
| 14 à 25 s | Un point de la carte est touché ; la carte se retourne et devient l'annonce | « Un quartier vous plaît ? Touchez un prix sur la carte : photos, prix, distance, tout est là. » |
| 25 à 35 s | Annonce sur téléphone, badge, contrôle des documents | « Et la confiance ? L'annonceur montre ses pièces, et l'équipe Keyli les contrôle. » |
| 35 à 46 s | Chambre, dates et prix se réunissent en un total | « Un séjour, un hôtel ? La chambre, les dates, le prix : vous voyez le total avant de réserver. » |
| 46 à 56 s | Un calendrier tourne jusqu'au 31 décembre 2027, puis la carte du pays | « Vous avez un bien ? Publier est gratuit jusqu'au 31 décembre 2027. D'Abidjan à Korhogo. » |
| 56 à 66 s | Ordinateur puis téléphone, guide numéroté | « Au bureau comme au téléphone. Et un guide vous montre tout, pas à pas. » |
| 66 à 75 s | Logo, signature Nguessan-IT SARL | « Keyli. Votre maison mérite la confiance. Cherchez et publiez, sur le web et sur iPhone. » |

| Fichier (`video/`) | Rôle |
|---|---|
| `src/recherche/elements.tsx` | Fenêtre avec caméra, contour, curseur, téléphone, titres, passages |
| `src/recherche/scenes.tsx`, `Recherche.tsx` | Huit scènes, coupes et montage |
| `scripts/musique-recherche.py` | Bande-son de 75 s (aucun droit d'auteur) |
| `scripts/rendre-morceaux.mjs` | Rendu par morceaux, reprend après une coupure |

```bash
node video/scripts/captures-hd.mjs "" guide      # captures du guide
python video/scripts/musique-recherche.py
cd video
node scripts/rendre-morceaux.mjs Recherche keyli-recherche-16x9.mp4 recherche.wav
node scripts/rendre-morceaux.mjs RechercheVerticale keyli-recherche-9x16.mp4 recherche.wav
```
Avec une voix : déposer une piste de 75 s calée sur le tableau dans
`public/voix/`, puis ajouter `voix/nom.wav` à la fin de la commande (l'image
n'est pas refaite). Mêmes règles que la grande publicité ; carnet, reçus et
messages sont inventés, les annonces portent la mention « Annonces
d'exemple ». Pour une version Android : changer la dernière phrase quand
l'application sera publique.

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
