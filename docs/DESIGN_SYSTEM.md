# DESIGN_SYSTEM — Charte visuelle exacte — Keyli

Consolide `LOGO.md` et `KEYLI_DASHBOARD_DESIGN_SPEC.md` en une seule
référence. **Toute couleur, typographie, rayon ou ombre utilisé dans un
écran vient de ce fichier** — jamais une valeur inventée à la volée dans un
composant. Source réelle des tokens : `src/index.css` et
`tailwind.config.ts` (déjà en place, ne pas en créer une version parallèle).

## ✅ Décision actée — différenciation volontaire, pas une dérive
Vérification faite en comparant ce fichier aux `:root{}` réellement présents
dans les 4 écrans maquettés (Accueil, Agence, Propriétaire, Chercheur) — la
palette n'est **pas unifiée**, et **c'est désormais un choix confirmé, pas
un oubli** : l'Accueil (public) garde son ton chaleureux (or, rayon
`0.9rem`), les 3 dashboards authentifiés gardent leur registre fonctionnel
(violet/orange/rouge contextuels, rayon `0.75rem`). Ne pas unifier ces
valeurs en implémentant — les deux registres sont voulus.

## ✅ Alignement sur le logo officiel (décision du porteur, 2026-11-02)
Le logo officiel (LOGO.md) est bleu roi `218 100% 36%` (#0046b8) et
turquoise `174 100% 33%` (#00a898). Le bleu nuit `--primary` est de la même
teinte (218°) : il reste la couleur principale (texte, boutons, meilleur
contraste). Changements :
- `--primary-glow` = bleu du logo (liens, accents secondaires, survol des
  boutons) — remplace le navy clair `218 47% 25%` ;
- nouveau `--turquoise` = accent du registre public (Accueil), à la place de
  l'or ; texte bleu nuit sur turquoise (contraste AA) — variante de bouton
  `turquoise` ;
- `--gold` conservé uniquement pour les étoiles des avis ;
- badge « Vérifié » inchangé (marque distincte, LOGO.md).
Les accents fonctionnels des dashboards (violet, orange, rouge) ne changent pas.

## Palette — tokens partagés par les 4 écrans
```
--primary        218 47% 12%    #1a1f2e   Navy — couleur dominante partout
--primary-glow   218 100% 36%   #0046b8   Bleu du logo — liens/accents secondaires (2026-11-02)
--success        142 71% 45%    #21c45d   Vert — vérifié, hausse, positif
--secondary      210 40% 96.1%  #eef2f7   Fond de carte/zone secondaire
--muted-fg       215.4 16.3% 43%  #5c6a80 Texte secondaire/gris (46,9 % → 43 % le 2026-10-31)
--border         214.3 31.8% 91.4%        Bordures
```
⚠️ `#22c55e` (vert Tailwind standard) a circulé dans une version précédente
de ce fichier comme équivalent de `--success` — ce n'est pas exact. La
valeur calculée réelle de `hsl(142 71% 45%)` est `#21c45d`. Utiliser la
valeur HSL comme référence, pas un hex mémorisé approximativement.

## Teintes de texte accessibles (audit axe, 2026-10-31)
Le vert, l'orange et le rouge de la palette sont trop clairs pour du texte
sur fond clair (contraste 2 à 3,8 pour un minimum WCAG AA de 4,5). Pour le
**texte** uniquement, utiliser leur variante foncée ; pastilles, fonds,
bordures, icônes et cœur favori gardent la couleur de base.
```
--success-texte      142 76% 26%   #107535   classe text-success-texte
--pending-texte      22 90% 36%    #ae4609   classe text-pending-texte
--destructive-texte  0 74% 42%     #ba1c1c   classe text-destructive-texte
```
Ne plus écrire `text-success`, `text-pending` ni `text-destructive` sur du
texte. Le badge « Vérifié » (image SVG) ne change pas : seul son libellé
passe en `text-success-texte`.

## Couleur d'accent — différenciée par écran (décision actée)
| Écran | Token d'accent | Valeur | Usage |
|---|---|---|---|
| Accueil (public) | `--turquoise` (depuis le 2026-11-02, remplace `--gold`) | `174 100% 33%` / `#00a898` | Bouton recherche, CTA, prix mis en avant |
| Dashboard Agence | `--purple` | `262 83% 58%` / `#7c3bec` | Tags "Leads", badge "Insight IA" |
| Dashboard Agence + Propriétaire | `--pending` | `25 95% 53%` | Statuts "en attente/en revue" |
| Dashboard Chercheur | `--destructive` | `0 84.2% 60.2%` | Cœur favori actif |

Le gold (`#b8862f`) est aussi la couleur des documents de marque (logo,
PRD, pitch deck — voir LOGO.md) — sur l'Accueil, c'est cohérent avec
l'identité de marque au sens large. Sur les dashboards, l'accent violet/
orange/rouge reste contextuel à l'action, pas à la marque — **confirmé
comme registre voulu** : public = chaleureux, application = fonctionnel.
Ne pas fusionner ces deux registres en implémentant, même par souci de
cohérence visuelle apparente.

## Rayons, ombres, espacement
```css
--radius: 0.75rem              /* dashboards — cartes, boutons */
--radius-accueil: 0.9rem       /* Accueil uniquement — différenciation actée, pas un écart */
--radius-pill: 999px           /* badges, chips, boutons pilule — cohérent partout */
--shadow-card: 0 4px 20px -4px hsl(218 47% 12% / 0.1)
--shadow-lift: 0 24px 48px -12px hsl(218 47% 12% / 0.28)   /* hover cartes */
```

## Typographie
- Titres : Cambria (serif) — utilisé sur les documents officiels (PRD,
  pitch deck) et les gros titres marketing (Accueil)
- Corps de texte / UI : police système par défaut (`-apple-system,
  BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`) — pas de police
  serif dans les dashboards ou formulaires, seulement sur les écrans
  marketing/documents


## Les deux marques — ne jamais confondre
| Marque | Usage | Fichier source |
|---|---|---|
| Logo Keyli (clé + toit) | Identité de marque : header, splash, favicon, icône d'app | `keyli_brand_assets/`, voir LOGO.md |
| Badge de vérification (cercle + coche) | Affiché SUR une annonce/un profil vérifié uniquement | `assets/keyli_verified_badge.svg` |

Détail complet des règles d'usage, palette de secours, et assets manquants
(logotype complet) : voir `LOGO.md`, qui reste la référence pour tout ce qui
touche à la marque elle-même. Ce fichier-ci couvre l'application de la
charte à l'interface (composants, écrans).

## Carte Google Maps (2026-11-01)
Fond de carte réglé dans Google Cloud (style « Keyli – web », associé au Map
ID), source : `docs/reference/google-maps-style-keyli.json`. Le format de
Google n'accepte que de l'hexadécimal : teintes dérivées des tokens —
`#1a1f2e` (--primary) pour les villes et autoroutes, `#0046b8`
(--primary-glow) pour les communes, `#5c6a80` (--muted-foreground) pour les
quartiers et rues, `#eef2f7` (--secondary) pour les zones urbaines,
turquoise `#00a898` éclairci (`#b9e6e1`, `#d3ede6`) pour l'eau et les parcs.
Repère : `src/lib/repereCarte.ts` (tokens CSS, pas de hex). Pas de logo ni de
badge « Vérifié » sur la carte.

## Emails (2026-11-01)
Modèles `supabase/templates/` (détail : `docs/MODULES/emails.md`). Les
clients mail ignorent les variables CSS : teintes recopiées en hexadécimal
depuis les tokens — fond `#eef2f7` (--secondary), carte blanche bordée
`#e2e8f0` (--border) avec filet turquoise `#00a898` (--turquoise), titres
Cambria `#1a1f2e` (--primary), bouton bleu nuit texte blanc, liens `#0046b8`
(--primary-glow), notes `#5c6a80` (--muted-foreground). Logo
`keyli-logo-240.png` affiché à 120 px. Jamais le badge « Vérifié ».

## Accueil et À propos (2026-11-04)
Décision du porteur : l'accueil garde ce qui sert à chercher —
`BanniereAccueil`, `CatalogueAccueil` (tous les biens publiés, vérifiés
d'abord, 20 par page, bascule Liste | Carte), `ExplorerCommunes`. La
présentation part dans `/a-propos` (`src/pages/APropos.tsx`) : qui
sommes-nous (fond bleu nuit + `MotifToits`), nos garanties (5 cartes),
`ParcoursConfiance`, `EspaceAnnonceurs`, `BandeauVision`, contact.
`AnnoncesVedette` est remplacé par le catalogue. Lien « À propos » dans
l'en-tête (visible aussi des visiteurs) et le pied de page.

## Recherche — colonne des filtres (2026-12-19)
Demande du porteur : classe `filtres-verre` (`src/index.css`), turquoise du
logo transparent à 80 % (`--turquoise` / 0.2), reflet blanc en haut à droite,
ombre turquoise. Champs blancs et texte bleu nuit (contraste AA) ; bordures et
survols suivent la teinte par redéfinition locale des tokens.

## Page d'accueil (2026-11-01) — historique, voir ci-dessus
Refonte « référence nationale » : `src/pages/Accueil.tsx` compose des blocs
indépendants de `src/components/accueil/` — `BanniereAccueil` (fond bleu
nuit, motif de toits turquoise `MotifToits` à 12 % d'opacité, halos flous
turquoise/bleu du logo, titre Cambria, `RechercheRapide` louer/acheter +
commune + type + budget, raccourcis vers les communes phares, carte « Que
garantit le badge Vérifié ? »), `AnnoncesVedette` (6 annonces réelles, tri
« vérifiées d'abord », section masquée si la base est vide),
`ParcoursConfiance` (4 étapes), `ExplorerCommunes` (toutes les communes de
la base), `EspaceAnnonceurs` (masqué pour les comptes chercheur/admin),
`BandeauVision` (Abidjan → Côte d'Ivoire → Afrique de l'Ouest).
Règles : aucun chiffre ni annonce inventés (les statistiques viendront de
la base quand le volume sera significatif) ; animations : registre
cinématique depuis le 2026-11-07 (ANIMATIONS.md) ; motif décoratif ≠ logo ; aucun badge « Vérifié » décoratif
(seule l'icône de la carte d'explication, sans le badge officiel).

## Composants dashboard — patterns visuels obligatoires
Détail complet : `KEYLI_DASHBOARD_DESIGN_SPEC.md` + captures dans
`design-reference/`. Résumé des règles non négociables :
- Carte KPI : label 12px/600 gris secondaire, valeur 24-26px/700 navy,
  variation en badge coloré (vert = hausse, rouge = baisse)
- Badge "Vérifié" : toujours vert `--success`, jamais une autre couleur
  même sur fond sombre
- Statut "en attente/en revue" : couleur `--pending` (orange `25 95% 53%`,
  token déclaré dans `src/index.css` avec les autres — voir tableau
  ci-dessus et KEYLI_DASHBOARD_DESIGN_SPEC.md §1) — jamais rouge (réservé
  aux erreurs) ni gris (réservé à l'inactif)
- Sidebar dashboard : fond navy plein sur Agence, fond blanc/bordure sur
  Propriétaire et Chercheur — cohérent avec les maquettes déjà livrées, ne
  pas harmoniser les trois sur un seul style sans le signaler d'abord (choix
  visuel déjà fait, pas un oubli)

## Écrans de référence
Voir `design-reference/*.png` pour l'aperçu visuel de chaque écran clé
(Accueil, dashboards Agence/Propriétaire/Chercheur) et
`keyli_dashboards_preview.html` pour la version interactive avec animations.
Les PNG sont des captures figées (pour référence rapide sans navigateur) —
la version HTML reste la référence de comportement (hover, transitions).
