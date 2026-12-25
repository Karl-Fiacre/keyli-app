# Module — Guide de visite du site

Demande du porteur du 2026-12-24 : à l'ouverture, guider le visiteur avec des
bulles numérotées et animées pour qu'il comprenne et utilise la plateforme.

## Fonctionnement
1. Première visite de l'accueil, visiteur non connecté, choix sur les cookies
   fait : après 2,2 s, une carte « Bienvenue sur Keyli » demande le but
   (« Je cherche » / « Je propose un bien »). Elle ne bloque pas la page.
2. Le parcours choisi (8 ou 4 étapes) passe d'un élément à l'autre, sur
   plusieurs pages : lumière sur l'élément, bulbe numéroté qui bat, bulle avec
   titre, explication et progression.
3. Fermé ou terminé : ne s'ouvre plus tout seul (`keyli.guide` dans le
   navigateur). Il se rouvre depuis l'accueil (« Découvrir Keyli en une
   minute »), le pied de page (« Guide du site ») et la page Aide.

Le parcours s'adapte : l'étape « Créer un compte » disparaît pour une
personne connectée ; un élément absent après 4 s est retiré et les numéros
restent continus ; le visiteur qui change de page lui-même ferme le guide.

## Fichiers
| Rôle | Fichier |
|---|---|
| Étapes, textes, place de la bulle, mémoire (+ tests) | `src/lib/guideVisite.ts` |
| Carte d'accueil, lumière, bulles | `src/components/guide/GuideVisite.tsx` (chargé à la demande) |
| Ouverture automatique ou demandée | `src/components/guide/DeclencheurGuide.tsx` (dans `MiseEnPage`) |
| Animations | `kf-guide-*` dans `src/styles/dashboard-animations.css` |

**Ajouter une étape** : poser `data-guide="nom"` sur l'élément, puis une entrée
dans `PARCOURS`. Un même nom peut exister en version ordinateur et téléphone :
le premier visible est choisi. Grand changement : augmenter `VERSION`.

## Accessibilité
Fenêtre modale annoncée, focus gardé dans la bulle puis rendu, flèches ← →,
Échap pour quitter ; mouvements réduits : la bulle se pose sans glisser.

## Limites
- Site web seulement ; l'application mobile n'a pas de guide.
- La préférence est propre à chaque navigateur.
