# Module — Disponibilité des biens

Demande du porteur du 2026-12-22. Migration
`20261222120000_disponibilite_biens_keyli.sql`, tests
`supabase/tests/disponibilite_biens_keyli.test.sql` et
`src/partage/lib/disponibilite.test.ts`.

## Règles

| État | Catalogue (recherche, carte, similaires, « Pour vous », plan du site) | Fiche par lien ou favori | Forfait |
|---|---|---|---|
| `disponible` | affiché | oui | compte |
| `indisponible` | retiré | oui, mention « indisponible », sans réservation | **compte toujours** |
| `vendu` (bien à vendre seulement) | retiré | **invisible des chercheurs**, photos comprises | mise en ligne close |

- Seul l'annonceur (propriétaire ou agence) change l'état, par
  `changer_disponibilite_keyli` ; la colonne n'est pas modifiable directement.
- « Indisponible » continue de compter dans le forfait : sinon une rotation
  d'annonces contournerait la limite. Le retour au catalogue est gratuit.
- « Vendu » archive l'annonce (`archived_at`). Une vente annulée est donc une
  annonce archivée puis republiée : nouvelle mise en ligne du mois
  (`docs/PRD_REGLES.md`), avec accord si le forfait est dépassé (KY003).
- L'annonceur et les administrateurs voient toujours le bien vendu.

## Séjours courts

- **Dates prises** : l'hôte ferme des nuits réservées hors de Keyli
  (`fermetures_sejour_keyli`) — logement entier, ou N chambres d'un type.
  Elles s'ajoutent aux réservations acceptées dans `occupation_sejour_keyli` :
  calendrier, devis, recherche par dates et acceptation en tiennent compte.
- Les fermetures ne sont lisibles que par l'hôte ; le public voit seulement
  des nuits complètes.
- Fermer des nuits n'annule jamais une réservation déjà acceptée.
- **Chambres** : « Rendre indisponible » un type de chambre (`actif`). Quand
  tous les types d'un hôtel sont indisponibles, l'hôtel quitte le catalogue
  (`chambres_ouvertes_keyli`) et y revient dès qu'un type rouvre.

## Écrans

- Web : `Mes annonces` (`ActionsDisponibilite`, `FermeturesSejour`,
  `GestionChambres`).
- Mobile : `Profil › Mes annonces et disponibilités` (`MesAnnonces`,
  `FermeturesSejour`). Ajouter ou modifier un type de chambre reste sur le site.

## Limites connues

- Pas de date de retour automatique : l'annonceur remet le bien disponible.
- Pas d'avertissement automatique aux personnes ayant mis le bien en favori.
- Les demandes de réservation en attente ne sont pas refusées d'office quand le
  bien devient indisponible : l'hôte y répond.
