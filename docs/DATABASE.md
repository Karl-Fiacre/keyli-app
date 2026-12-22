# Keyli — Structure de la base de données (Supabase / PostgreSQL)

## ⚠️ DÉCISION ACTÉE : nouveau compte Supabase, schéma reconstruit de zéro

Le schéma décrit ci-dessous est **l'ancien schéma**, celui de l'implémentation
pilote actuelle — il est conservé dans ce document comme référence
(nommage des colonnes, logique métier déjà validée) mais **n'est pas repris
tel quel** dans le nouveau projet. Le nouveau schéma part de zéro sur un
nouveau compte Supabase, avec PostGIS activé dès la première migration (voir
MODULES/geolocalisation.md) et les 5 écarts listés dans MODULES/README.md
corrigés par construction plutôt que migrés.

**Ce que Claude Code doit faire avec ce document** : s'en servir comme
référence de nommage et de logique métier (quelles colonnes existent,
quelles règles s'y appliquent), PAS comme script de migration à rejouer tel
quel. Toute nouvelle migration doit repartir d'un schéma propre : tables
suffixées `_keyli` uniquement dès la première migration (pas de version
non suffixée créée puis corrigée), enums corrects dès le départ (voir
l'écart `subscription_plan_keyli` ci-dessous — à corriger dans le schéma
neuf, pas migré depuis l'ancien).

---

Ce document reflète le schéma réel extrait des migrations existantes
(`supabase/migrations/*.sql`) au moment de la rédaction — pas un schéma
théorique. Toute colonne non listée ici n'est pas confirmée : vérifier la
migration correspondante avant de s'appuyer dessus.

## ⚠️ Dette technique — tables et enums en double, NE PAS UTILISER les non suffixés

Les premières migrations (septembre 2025) ont créé deux jeux parallèles.
**Seuls les noms suffixés `_keyli` sont canoniques.**

| Non suffixé (LEGACY — ne jamais utiliser) | Canonique (`_keyli`) |
|---|---|
| `properties` | `properties_keyli` |

| `property_media` | `property_media_keyli` |
| `document_status` (enum) | `document_status_keyli` (enum) |
| `document_type` (enum) | `document_type_keyli` (enum) |
| `property_status` (enum) | `property_status_keyli` (enum) |
| `property_type` (enum) | `property_type_keyli` (enum) |
| `report_status` (enum) | `report_status_keyli` (enum) |
| `subscription_plan` (enum) | `subscription_plan_keyli` (enum) |
| `subscription_status` (enum) | `subscription_status_keyli` (enum) |
| `transaction_status` (enum) | `transaction_status_keyli` (enum) |

Note : `subscription_plan_keyli` figure ici comme référence historique de
nommage — dans le nouveau schéma, il est en plus **remplacé** par la table
`plans_keyli` (voir plus bas), pas seulement renommé.

Action requise avant la Phase 0 du calendrier de développement : migration de
nettoyage qui supprime (ou renomme en `_deprecated`) les objets non suffixés,
après vérification qu'aucune donnée réelle n'y est stockée. Claude Code ne
doit ni lire ni écrire sur les objets non suffixés, même s'ils apparaissent
dans l'auto-complétion des types générés.

## Enums canoniques
```sql
user_role_keyli            ('user','owner','agency','admin')
property_type_keyli        ('maison','duplex','villa','appartement','studio',
                             'residence_meublee','auberge','hotel','bureau','magasin',
                             'terrain')  -- terrain : ajouté le 2026-11-21
property_status_keyli      ('a_louer','a_vendre')
document_type_keyli        ('acd','registre','extrait_naissance','cert_residence')
document_status_keyli      ('pending','approved','rejected')
subscription_status_keyli  ('active','expired','canceled')
transaction_status_keyli   ('pending','completed','failed')
report_status_keyli        ('pending','reviewed','resolved')
inscription_status_keyli   ('en_attente','contacte','converti','rejete')
priority_level_keyli       ('haute','moyenne','basse')
```
`subscription_plan_keyli` (ancien enum `owner_agency`/`basic_user`) est
**remplacé par la table `plans_keyli`** dans le nouveau schéma — voir
section "Tables à créer" plus bas pour le schéma complet et les 3 forfaits.
Ne pas recréer cet enum sur le nouveau projet.

## Tables principales (colonnes confirmées dans les migrations)

### profiles_keyli
```sql
id                  UUID PK
user_id             UUID REFERENCES auth.users(id) UNIQUE NOT NULL
email               TEXT              -- null : compte ouvert avec un numéro (2026-12-12)
first_name          TEXT
last_name           TEXT
phone               TEXT
role_keyli          TEXT DEFAULT 'user'   -- ⚠️ TEXT, pas user_role_keyli — incohérence à vérifier
photo_url           TEXT
verified            BOOLEAN DEFAULT false
verification_date   TIMESTAMPTZ
id_number           TEXT
id_validity_date    DATE
rating_avg          NUMERIC(3,2) DEFAULT 0
created_at / updated_at
```

### properties_keyli
```sql
id              UUID PK
owner_id        UUID REFERENCES auth.users(id)
title           TEXT NOT NULL
type            property_type_keyli NOT NULL
status          property_status_keyli NOT NULL
price           NUMERIC NOT NULL
description     TEXT
city            TEXT NOT NULL
neighborhood    TEXT
geolocation     POINT
area_m2         NUMERIC
rooms           INTEGER
bathrooms       INTEGER
furnished       BOOLEAN DEFAULT false
video_url       TEXT
main_image_url  TEXT
is_verified     BOOLEAN DEFAULT false
created_at / updated_at
```
⚠️ Dans l'ancien schéma, `geolocation` était un `POINT` PostgreSQL natif,
sans extension géospatiale (ni PostGIS ni earthdistance/cube) — recherche
par rayon impossible. **Décision actée pour le nouveau schéma** : PostGIS
activé dès la première migration, `geolocation geography(Point, 4326)` avec
index GiST — voir MODULES/geolocalisation.md avant tout code de recherche
géographique par distance.
Champ `neighborhood` (TEXT libre) — c'était la colonne de l'ancien schéma.
**Décision actée pour le nouveau schéma (Option A)** : remplacé par
`quartier_id` (FK vers `quartiers_keyli`, lui-même rattaché à
`communes_keyli`) — voir section "Décisions actées" plus bas et
`reference/schema_cible_reference.sql` pour le schéma complet avec seed.

### property_media_keyli
```sql
id           UUID PK
property_id  UUID REFERENCES properties_keyli(id)
media_type   TEXT CHECK IN ('image','video')
url          TEXT NOT NULL
order_index  INTEGER DEFAULT 0
created_at
```

### documents_keyli
```sql
id            UUID PK
user_id       UUID REFERENCES auth.users(id)
property_id   UUID REFERENCES properties_keyli(id) NULL
doc_type      document_type_keyli NOT NULL
file_url      TEXT NOT NULL
status        document_status_keyli DEFAULT 'pending'
review_notes  TEXT
created_at / reviewed_at
```

### subscriptions_keyli
```sql
id                    UUID PK
user_id               UUID REFERENCES auth.users(id)
plan_id               UUID REFERENCES plans_keyli(id) NOT NULL   -- voir section "Tables à créer" plus bas
amount                DECIMAL(10,2) NOT NULL
status                subscription_status_keyli DEFAULT 'active'
start_date            TIMESTAMPTZ NOT NULL
end_date              TIMESTAMPTZ NOT NULL
paystack_payment_id   TEXT
rappel_j7_pour        TIMESTAMPTZ   -- échéance pour laquelle le rappel J-7 est parti (2026-10-25)
rappel_j1_pour        TIMESTAMPTZ   -- idem J-1
created_at / updated_at
```

### transactions_keyli
```sql
id               UUID PK
user_id          UUID REFERENCES auth.users(id)
subscription_id  UUID REFERENCES subscriptions_keyli(id) NULL
amount           DECIMAL(10,2) NOT NULL
currency         TEXT DEFAULT 'XOF'
status           transaction_status_keyli DEFAULT 'pending'
paystack_ref     TEXT
created_at
```

### ratings_keyli
```sql
id             UUID PK
property_id    UUID REFERENCES properties_keyli(id)
rater_id       UUID NOT NULL
rated_user_id  UUID NOT NULL
rating         INTEGER CHECK (1-5)
comment        TEXT
created_at / updated_at
UNIQUE(property_id, rater_id)   -- une seule note par utilisateur par bien
```

### messages_keyli
```sql
id           UUID PK
from_user    UUID REFERENCES auth.users(id)  -- ⚠️ FK vers profiles(user_id), pas profiles_keyli — à vérifier
to_user      UUID REFERENCES auth.users(id)
property_id  UUID REFERENCES properties_keyli(id)
body         TEXT NOT NULL
read         BOOLEAN DEFAULT false
created_at
```

### reports_keyli
```sql
id            UUID PK
reporter_id   UUID REFERENCES auth.users(id)
property_id   UUID REFERENCES properties_keyli(id)
reason        TEXT NOT NULL
status        report_status_keyli DEFAULT 'pending'
created_at / updated_at
```

### audit_logs_keyli
```sql
id           UUID PK
admin_id     UUID NOT NULL
action       TEXT NOT NULL
entity_type  TEXT NOT NULL   -- 'document' | 'property' | 'user' | 'report' | 'subscription'
entity_id    TEXT
details      JSONB DEFAULT '{}'
created_at
INDEX (admin_id) / (created_at DESC) / (entity_type, entity_id)
```

### feedback_keyli
```sql
id              UUID PK
user_id         UUID NOT NULL
type            TEXT CHECK IN ('recommendation','complaint','bug','suggestion')
subject         TEXT NOT NULL
message         TEXT NOT NULL
status          TEXT DEFAULT 'pending' CHECK IN ('pending','reviewed','resolved','dismissed')
admin_response  TEXT
created_at / updated_at
```

### inscription_pilot_keyli
```sql
id              UUID PK
email           TEXT UNIQUE NOT NULL
first_name / last_name / phone
city            TEXT DEFAULT 'Abidjan'
property_type   property_type_keyli
budget          NUMERIC
message         TEXT
status          inscription_status_keyli DEFAULT 'en_attente'
priority_level  priority_level_keyli DEFAULT 'moyenne'
source          TEXT DEFAULT 'pilot_landing'   -- 'page_pilote' depuis /pilote
-- Ajouts du 2026-11-06 (Sprint 5, migration 20261112120000_lancement_pilote_keyli)
profil          TEXT CHECK IN ('proprietaire','agence','chercheur')
commune         TEXT            -- nom d'une commune de communes_keyli
nom_agence      TEXT            -- obligatoire si profil = 'agence' (contrôlé par la fonction)
nb_biens        INTEGER CHECK 0..10000   -- annonceurs seulement
note_admin      TEXT CHECK ≤ 2000        -- note interne de l'équipe
created_at / updated_at
```
Depuis le 2026-11-06 : plus d'insertion directe (l'unicité de l'email
révélerait les adresses déjà inscrites). Envoi par
`candidater_pilote_keyli(...)` (security definer, visiteurs compris) :
validation, email en minuscules, 100 candidatures par heure au plus sur la
plateforme, réponse identique que l'email soit connu ou non, mise à jour
d'une candidature encore `en_attente`. Lecture admin par
`candidatures_pilote_keyli(statut)` (avec `compte_cree`), suivi par
`suivi_pilote_keyli()`. L'admin modifie `status`, `priority_level`,
`note_admin`.

### onboarding_checklists_keyli
```sql
id            UUID PK
user_id       UUID REFERENCES auth.users(id)
step          VARCHAR(100) NOT NULL
completed     BOOLEAN DEFAULT false
completed_at  TIMESTAMPTZ
notes         TEXT
created_at / updated_at
```

### marketing_templates_keyli
```sql
id               UUID PK
name             VARCHAR(255) NOT NULL
type             VARCHAR(50) NOT NULL  -- 'whatsapp' | 'facebook' | 'instagram'
title            TEXT
content          TEXT NOT NULL
image_url        TEXT
target_audience  VARCHAR(100)
created_by       UUID REFERENCES auth.users(id)
created_at / updated_at
```

### signup_attempts_keyli
```sql
id             UUID PK
email / first_name / last_name / phone / role   TEXT
step_reached   TEXT DEFAULT 'form_started'
error_message  TEXT
user_agent     TEXT
completed      BOOLEAN DEFAULT false
created_at / completed_at
```
Table de l'ancien schéma pour le tracking d'entonnoir d'inscription,
reprise dans le schéma neuf avec ce seul rôle. Le tracking des recherches
par quartier (PRD 7.2) ne s'appuie PAS dessus : source actée =
`property_interactions_keyli` (voir MODULES/analytics-tracking.md).

### payment_attempts_keyli
```sql
id                 UUID PK
user_id            UUID
email              TEXT
plan_type          TEXT
amount             NUMERIC
status             TEXT DEFAULT 'initiated'
error_message      TEXT
paystack_reference TEXT
created_at
```

## Row-Level Security
RLS activée sur toutes les tables listées. Policies exactes non reproduites
ici — vérifier `supabase/migrations/*.sql` avant toute modification de policy,
ne jamais assumer une policy par défaut de type "propriétaire uniquement" sans
vérifier (ex. `ratings_keyli` a une policy `SELECT` publique intentionnelle :
"Anyone can view ratings").

## Tables à créer (n'existent pas encore)
- Extension PostGIS activée dès la première migration du nouveau projet
  (décision actée, voir MODULES/geolocalisation.md) — `geolocation` devient
  `geography(Point, 4326)` avec index GiST dès la création de la table,
  jamais un `POINT` legacy.
- `property_interactions_keyli` (tracking vues/clics) — voir
  MODULES/analytics-tracking.md, schéma complet déjà spécifié.

## ⚠️ DÉCISION ACTÉE (2026-09-28) — sécurité de profiles_keyli
La policy `FOR ALL USING (auth.uid() = user_id)` du schéma de référence
laissait un utilisateur modifier son propre `role_keyli` (→ `admin`),
`verified` ou `rating_avg`. Remplacée, dans la migration
`20260928120100_profiles_keyli.sql`, par :
- **Création par trigger** `on_auth_user_created_keyli` (fonction
  `handle_new_user_keyli`, SECURITY DEFINER) à chaque insertion dans
  `auth.users`. Métadonnées lues dans `options.data` du signUp :
  `role_keyli`, `first_name`, `last_name`, `phone`. Seuls `user`, `owner`,
  `agency` sont acceptés ; `admin` ou rôle inconnu → l'inscription échoue ;
  rôle absent → `user`.
  Depuis `20261124120000_connexion_sociale_keyli.sql` (connexion Google,
  Apple, Facebook) : à défaut de `first_name`/`last_name`, le trigger lit
  `given_name`/`family_name`, sinon découpe `full_name`/`name` (premier mot
  = prénom). Un compte créé par un fournisseur a donc le rôle `user` et
  accepte les CGU à l'écran dédié au premier lancement.
- **Lecture** : son propre profil uniquement (aucune lecture publique pour
  l'instant — à décider avec annonces/notation, sans jamais exposer email,
  téléphone ni pièce d'identité).
- **Modification** : son propre profil, et seulement `first_name`,
  `last_name`, `phone`, `photo_url` (privilèges par colonne). `role_keyli`,
  `verified`, `verification_date`, `rating_avg`, `email`, `id_number`,
  `id_validity_date` : serveur uniquement (Edge Function ou admin).
- **Aucun INSERT/DELETE** côté client. `anon` n'a aucun droit sur la table.
- Création d'un admin : SQL direct uniquement (seul chemin d'élévation de
  rôle tant qu'un back-office dédié n'est pas décidé, voir MODULES/auth.md).
- `updated_at` mis à jour par le trigger générique `set_updated_at_keyli()`,
  à réutiliser sur les prochaines tables.
Tests : `supabase/tests/profiles_keyli_rls.test.sql` (pgTAP, rejoués en CI).

## ⚠️ DÉCISION ACTÉE — plans_keyli remplace subscription_plan_keyli (Option B)
```sql
CREATE TABLE plans_keyli (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code                        TEXT UNIQUE NOT NULL,   -- 'proprietaire' | 'agence_moyenne' | 'grande_agence'
  nom                         TEXT NOT NULL,
  seuil_min                   INTEGER NOT NULL,
  seuil_max                   INTEGER,                -- NULL = illimité (aucun forfait depuis le 2026-10-01 : grande agence = 30)
  prix_mensuel                NUMERIC(10,2) NOT NULL,
  prix_depassement_unitaire   NUMERIC(10,2),           -- prix par annonce au-delà du seuil
  actif                       BOOLEAN DEFAULT true,
  created_at / updated_at
);

-- subscriptions_keyli.plan (actuellement subscription_plan_keyli) devient :
ALTER TABLE subscriptions_keyli
  DROP COLUMN plan,  -- ⚠️ sur le nouveau schéma uniquement — pas de migration de données existantes
  ADD COLUMN plan_id UUID REFERENCES plans_keyli(id) NOT NULL;
```
Données à insérer dès la migration (seed, voir PRD section 11.1) :
```sql
INSERT INTO plans_keyli (code, nom, seuil_min, seuil_max, prix_mensuel, prix_depassement_unitaire) VALUES
  ('proprietaire',    'Propriétaire',    1,  4,    5000,  1500),
  ('agence_moyenne',  'Agence Moyenne',  5,  10,   15000, NULL),  -- pas de dépassement unitaire, palier fixe
  ('grande_agence',   'Grande Agence',   11, NULL, 25000, 1000);
-- ⚠️ seuil_max de grande_agence passé à 30 le 2026-10-01 (décision du porteur
-- de projet, migration 20261001140000_plafond_grande_agence_keyli.sql)
```
`subscription_plan_keyli` (l'enum) n'est plus utilisé dans le nouveau schéma
— ne pas le recréer par réflexe de cohérence avec l'ancien.

**Créée le 2026-10-01** (migration `20261001120000_plans_keyli.sql`, seed
inclus). Accès : lecture publique (`anon` + `authenticated`) des seuls
forfaits `actif = true` ; aucune écriture côté client (privilèges retirés)
— modification par SQL direct ou future Edge Function admin. L'accès d'un
abonné à un forfait désactivé depuis sa souscription sera ouvert avec
`subscriptions_keyli`. Tests : `supabase/tests/plans_keyli_rls.test.sql`.

## ⚠️ DÉCISION ACTÉE — agents internes à l'agence (pas de compte séparé)
Un seul compte de connexion par agence (`role_keyli = 'agency'`) — les agents
ne se connectent jamais individuellement. Une petite table de référence,
pas un champ texte libre (même erreur que `neighborhood` à éviter) :
```sql
CREATE TABLE agency_agents_keyli (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_user_id  UUID REFERENCES auth.users(id) NOT NULL,
  nom             TEXT NOT NULL,
  actif           BOOLEAN DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(agency_user_id, nom)
);

ALTER TABLE properties_keyli ADD COLUMN agent_id UUID REFERENCES agency_agents_keyli(id) NULL;
```
Le tableau "Performance de l'équipe" du dashboard Agence (dashboard.md)
devient une jointure `properties_keyli.agent_id → agency_agents_keyli`,
agrégée par agent — pas un système d'authentification séparé, pas de RLS
supplémentaire (le compte agence reste seul propriétaire de ses données).
`agent_id` est nullable : une annonce peut rester non attribuée à un agent
précis.

**Créée le 2026-10-01** (migration `20261001150000_agency_agents_keyli.sql`).
Accès : une agence lit, crée, renomme et désactive SES agents ; création et
modification réservées au rôle `agency` ; aucune suppression (un agent qui
part est désactivé, `actif = false`, pour garder l'historique) ;
`agency_user_id` non modifiable après création. Fonction
`current_user_role_keyli()` (SECURITY DEFINER) introduite pour les policies
par rôle — réutilisable. Tests : `supabase/tests/agency_agents_keyli_rls.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-02) — properties_keyli / property_media_keyli
Créées le 2026-10-02 (migration `20261002130000_properties_keyli.sql`), avec
les enums `property_type_keyli` et `property_status_keyli`. Écarts avec le
schéma de référence :
- **`archived_at TIMESTAMPTZ`** (nouvelle colonne) : NULL = publiée,
  renseignée = archivée. Une annonce n'est jamais supprimée.
- **`geolocation geography(Point, 4326) NOT NULL`** : point GPS obligatoire
  (MODULES/geolocalisation.md).
- Index de recherche composite `idx_properties_recherche (quartier_id, type,
  price)` à la place de l'index simple sur `quartier_id` (qu'il couvre).
- Index `idx_property_media_property (property_id, order_index)`.
Accès :
- Lecture publique de toute annonce non archivée, vérifiée ou non ; le
  propriétaire voit aussi ses archivées. Médias visibles si l'annonce l'est.
- Publication et modification : rôles `owner` et `agency`, pour leur propre
  compte ; `agent_id` doit appartenir à l'agence qui publie.
- Non modifiables par le client : `is_verified` (admin), `views_count`,
  `contacts_count` (trigger analytics), `main_image_url` (trigger
  `sync_main_image_keyli`), `owner_id` après création. Aucune suppression
  d'annonce ; un média, lui, peut être retiré.
- Pas encore appliqué (tables manquantes) : limite du forfait à la
  publication, registre de commerce obligatoire pour une agence.
Tests : `supabase/tests/properties_keyli_rls.test.sql`.

## ⚠️ DÉCISION ACTÉE (2026-10-22) — nom de l'agence (raison sociale)
Migration `20261022120000_nom_agence_keyli.sql`. Nouvelle colonne
`profiles_keyli.nom_agence TEXT` :
- **Obligatoire à l'inscription d'une agence** (`options.data.nom_agence` du
  signUp ; sinon l'inscription échoue, code 22023) ; ignoré pour les autres
  rôles.
- Modifiable par l'agence tant qu'elle n'est pas vérifiée ; jamais vide ;
  **figé après vérification** (trigger `controler_nom_agence_keyli`, refus
  42501) — seul un admin le corrige via `admin_modifier_nom_agence_keyli(user,
  nom, motif)`, journalisé.
- Le profil public d'une agence affiche ce nom (`profils_publics_keyli`).
Tests : `supabase/tests/nom_agence_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-21) — retrait de vérification et suspension de compte
Migration `20261021120000_moderation_comptes_keyli.sql`. Décisions du porteur
de projet :
- **Nouvelles colonnes `profiles_keyli`** : `suspendu BOOLEAN NOT NULL DEFAULT
  false`, `suspension_fin TIMESTAMPTZ` (NULL = indéfinie), `suspension_motif
  TEXT` — jamais modifiables par le client. `compte_actif_keyli(user)` : une
  suspension dont la date de fin est passée est levée d'elle-même.
- **Retrait de vérification** (admin, motif obligatoire) :
  `admin_retirer_verification_compte_keyli(user, motif)` → `verified = false`,
  pièces approuvées (extrait, certificat, registre) passées « rejetées » avec le
  motif ; `admin_retirer_verification_bien_keyli(bien, motif)` →
  `is_verified = false`, ACD passé « rejeté ». Le compte redépose ses pièces.
- **Suspension** (admin, motif obligatoire ; un admin ou super_admin ne l'est
  que par le super_admin ; jamais soi-même) :
  `admin_suspendre_compte_keyli(user, motif, fin facultative)` et
  `admin_reactiver_compte_keyli(user, note)`. Effets : connexion bloquée
  (`auth.users.banned_until` = date de fin, ou + 100 ans si indéfinie),
  annonces masquées au public (pas archivées), **écritures bloquées même avec
  une session ouverte** — policies RESTRICTIVES « Compte suspendu : … » sur
  toutes les tables où un utilisateur écrit et sur `storage.objects`.
- Notifications : nouveaux types `verification_retiree`, `compte_suspendu`,
  `compte_reactive` (avec le motif). Toutes les actions sont journalisées.
Tests : `supabase/tests/moderation_comptes_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-06) — quartiers tendance
Migration `20261006120000_quartiers_tendance_keyli.sql`. Décisions du porteur
de projet : popularité = sessions distinctes ayant cherché le quartier OU vu
une de ses annonces ; fenêtre 30 jours, prix comparés aux 30 jours précédents ;
recalcul chaque nuit ; repli sur la commune sous 5 annonces.
- **`quartiers_tendance_keyli`** (nouvelle table, instantané) : une ligne par
  quartier et par commune (`niveau`, `zone_id`, `commune_id`, `nom`) ;
  `score_popularite`, `sessions_recherche`, `sessions_vue` ; prix séparés
  **location / vente** (`nb_*`, `prix_moyen_*`, `prix_moyen_*_prec`,
  `tendance_*_pct`) — une moyenne mêlant loyers et prix de vente n'aurait pas
  de sens ; `prix_fiable` (≥ 5 mises en ligne sur la période) ; période et
  date de calcul. Lecture publique, aucune écriture client.
- Calcul `calculer_quartiers_tendance_keyli()` (remplace l'instantané) :
  popularité depuis `property_interactions_keyli` (quartier copié à
  l'événement), prix depuis `property_publications_keyli` (republications
  comprises). Planifié par **pg_cron** (`keyli-quartiers-tendance`, 02:00
  UTC = Abidjan) et exécuté une fois à la migration.
- Vues : `quartiers_populaires_keyli` (chips de l'Accueil, par score — le
  nombre affiché est un réglage d'écran) et `tendances_prix_keyli` (TrendBar :
  le quartier s'il est fiable, sinon sa commune).
Tests : `supabase/tests/quartiers_tendance_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-05) — notifications in-app et alertes de recherche
Migration `20261005140000_notifications_alertes_keyli.sql`. Décisions du
porteur de projet : notification immédiate dans l'application ; critères =
filtres de recherche + rayon ; au plus 10 notifications par alerte et par jour.
- **`notifications_keyli`** (nouvelle table, générique) : id, user_id, type
  (CHECK, aujourd'hui `alerte_recherche` — liste à étendre : messages,
  vérification, expiration…), titre, contenu, property_id, alert_id, lue,
  created_at. Lecture et « lue » par son titulaire ; création par le serveur
  uniquement (triggers, Edge Functions). Index : non lues, par date, par
  alerte.
- **Critères d'alerte validés** (`criteres_alerte_valides_keyli`, CHECK sur
  `search_alerts_keyli.criteres`) : clés `commune_id`, `quartier_id` (uuid),
  `type`, `status`, `prix_min`, `prix_max`, `rooms_min` (≥ 0), `furnished`
  (booléen), `lat` + `lng` + `rayon_km` (ensemble, rayon 0,1 à 50 km) ;
  toute autre clé est refusée.
- **Déclenchement** : trigger `notifier_alertes_keyli` à la publication et à
  la republication d'une annonce ; correspondance par
  `annonce_correspond_alerte_keyli` (rayon via PostGIS) ; jamais pour sa
  propre annonce ni pour une alerte désactivée ; plafond de 10 par alerte et
  par jour ; `derniere_notification_at` mise à jour. Contenu : « titre —
  350 000 XOF ».
- Reste : l'email (Edge Function, fournisseur à choisir) et le push mobile
  (Phase 3). Le parcours de toutes les alertes actives à chaque publication
  convient au pilote ; à revoir si le volume d'alertes grossit fortement.
Tests : `supabase/tests/notifications_alertes_keyli.test.sql`.

## ⚠️ DÉCISION ACTÉE (2026-10-05) — notation après visite ou lead conclu
Migration `20261005130000_notation_apres_visite_keyli.sql` (remplace la règle
provisoire « échange de messages » du 2026-10-02) :
- On note, dans les deux sens, seulement après une **visite effectuée** OU un
  **lead conclu** entre les deux personnes sur ce bien (fonction
  `relation_notable_keyli(bien, autre)`, SECURITY DEFINER, qui ne renseigne
  que sur l'appelant).
- Unicité `ratings_keyli_une_note_par_personne (property_id, rater_id,
  rated_user_id)` au lieu de `UNIQUE(property_id, rater_id)` : un
  propriétaire note chacun de ses locataires successifs, une fois chacun.
Tests : `supabase/tests/notation_apres_visite_keyli.test.sql`.

## ⚠️ DÉCISION ACTÉE (2026-10-05) — profil public (vue profils_publics_keyli)
Migration `20261005120000_profils_publics_keyli.sql`. `profiles_keyli` reste
lisible par son seul titulaire (et l'admin) ; le public passe par la vue
`profils_publics_keyli` (lecture seule, visiteurs compris) :
- `user_id`, `nom_affiche`, `photo_url`, `role_keyli`, `verified`,
  `rating_avg`, `membre_depuis` (= `created_at`).
- `nom_affiche` : particulier → « Prénom I. » (initiale du nom) ; agence →
  nom complet ; sans nom → « Membre Keyli » / « Agence Keyli ».
- Jamais : email, téléphone, n° / validité de pièce, date de vérification,
  nom de famille brut. Comptes admin et super_admin exclus.
- Vue en `security_invoker = false` : c'est elle qui fait le tri des colonnes.
Depuis le 2026-10-22, une agence s'affiche sous son `nom_agence` (voir plus haut).
Tests : `supabase/tests/profils_publics_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-05) — property_interactions_keyli
Créée le 2026-10-05 (migration `20261004120000_interactions_keyli.sql`), avec
l'enum `interaction_type_keyli`. Colonnes et index du schéma de référence,
plus :
- CHECK : `session_id` de 8 à 100 caractères ; `source` parmi search / map /
  recommandation / lien_direct / quartier_tendance ; un événement porte sur
  une annonce, sauf `search_neighborhood` qui porte sur un quartier
  (`quartier_id` obligatoire). Index `idx_interactions_session_vue`
  (anti-inflation).
- Trigger `preparer_interaction_keyli` : `user_id` imposé (utilisateur
  connecté, NULL si anonyme), `created_at` = now(), `quartier_id` **copié
  depuis l'annonce** au moment de l'événement (jamais celui envoyé par le
  client quand une annonce est concernée).
- Trigger `compter_interaction_keyli` : `views_count` (pas de recomptage d'une
  même session sur un même bien avant 30 min) et `contacts_count`
  (click_contact / click_phone / click_whatsapp).
- Le trigger `updated_at` de `properties_keyli` ne réagit plus qu'aux vraies
  modifications (liste de colonnes) : une vue ou un contact compté ne change
  pas la « dernière activité » d'une annonce.
- Accès : écriture ouverte (visiteurs compris) sur une annonce visible ;
  lecture par le propriétaire du bien et l'admin ; aucune lecture publique.
Reste : webhook `process-interaction-webhook` (Dashboard) et calcul de
tendance (MODULES/quartiers-tendance.md, non tranché).
Tests : `supabase/tests/interactions_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-03) — favorites_keyli / search_alerts_keyli
Créées le 2026-10-03 (migration `20261003130000_favoris_alertes_keyli.sql`).
Colonnes du schéma de référence, plus :
- `favorites_keyli` : bascule — ajout sur une annonce visible (publiée, ou
  la sienne), retrait par suppression (second clic) ; privés à leur
  titulaire ; `UNIQUE(user_id, property_id)`.
- `search_alerts_keyli` : CHECK `criteres` = objet JSON non vide ; index
  `idx_search_alerts_user_actif (user_id, actif)` ; l'utilisateur crée,
  modifie, désactive / réactive ses alertes, jamais de suppression ;
  `derniere_notification_at` réservée au serveur. Mécanisme de notification
  toujours à trancher (MODULES/annonces.md).
Tests : `supabase/tests/favoris_alertes_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-11-08) — stabilisation pré-mobile (Sprint 11-12)
Migrations `20261117120000_securite_droits_keyli.sql`,
`20261117130000_email_profil_synchronise_keyli.sql` et
`20261117140000_disponibilite_recherche_keyli.sql`, détail :
`docs/MODULES/stabilisation-pre-mobile.md`. Aucune table ni colonne nouvelle.
- **Droits par défaut supprimés** : Supabase accordait tous les droits à
  `anon` et `authenticated` sur chaque nouvel objet de `public`. Désormais
  aucun (tables, séquences, fonctions créées par `postgres`) : chaque
  migration accorde explicitement le strict nécessaire, comme c'était déjà
  la pratique.
- Droits exacts rétablis sur 3 tables où le retrait avait été oublié :
  `emails_sortants_keyli` (lecture des comptes, filtrée admin par la
  policy), `reservations_keyli` (lecture des comptes seulement : aucun droit
  visiteur), `types_chambres_keyli` (lecture pour tous ; insertion et mise à
  jour **par colonne** pour les comptes, `property_id` non modifiable). Plus
  aucun TRUNCATE, REFERENCES ni TRIGGER pour les comptes.
- `synchroniser_email_profil_keyli()` (security definer, serveur
  uniquement) + déclencheur `on_auth_user_email_keyli` sur `auth.users` :
  `profiles_keyli.email` suit l'adresse confirmée dans Auth.
- `rechercher_annonces_keyli` : la disponibilité d'un logement (hors hôtel)
  passe par `occupation_sejour_keyli` au lieu de lire `reservations_keyli`
  (masquée par la RLS aux visiteurs et aux autres comptes). Signature
  inchangée.
Tests : `supabase/tests/audit_securite_keyli.test.sql` (13 contrôles
permanents : RLS, suffixe, droits, fonctions ouvertes aux visiteurs, vues,
stockage, droits par défaut), `email_profil_keyli.test.sql` (4 tests),
2 tests ajoutés à `reservations_sejours_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-11-08) — fiabilisation des paiements (Sprint 9)
Migration `20261116120000_fiabilisation_paiements_keyli.sql`, détail :
`docs/MODULES/paiements.md`.
- `payment_attempts_keyli` : nouvelles colonnes `motif_refus` (réponse de
  la banque ou de l'opérateur, 300 caractères), `verifications` (entier,
  0) et `derniere_verification` (horodatage) ; index partiel
  `idx_payment_attempts_a_verifier` (statuts initiated et failed). Le
  statut `abandoned` (déjà prévu) est désormais utilisé.
- `notifications_keyli` : nouveau type `paiement_echoue` (envoyé aussi par
  email).
- `echec_paiement_keyli(référence, message, motif_refus, notifier)`
  remplace la version à deux paramètres ; `abandonner_paiement_keyli` ;
  `prendre_paiements_a_verifier_keyli` ;
  `declencher_rapprochement_paiements_keyli` (tâche
  `keyli-rapprochement-paiements`, toutes les 15 min) — serveur uniquement.
- Surveillance : `anomalies_paiements_keyli` (serveur),
  `surveiller_paiements_keyli` (tâche `keyli-surveillance-paiements`,
  chaque heure à :40, écrit dans `erreurs_client_keyli`).
- Admin : `controles_paiements_keyli`, `synthese_paiements_keyli(début,
  fin)`, `paiements_admin_keyli(statut, limite)`.
Tests : `supabase/tests/fiabilisation_paiements_keyli.test.sql` (25 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-11-08) — optimisation de la conversion (Sprint 8)
Migration `20261115120000_conversion_annonces_keyli.sql`, détail :
`docs/MODULES/conversion.md`. Aucune table ni colonne nouvelle.
- `property_interactions_keyli` : le site enregistre désormais
  `click_contact` (bouton « Contacter » du bandeau mobile, « Se connecter
  pour contacter », envoi du premier message). `contacts_count` de
  `properties_keyli` compte donc ces intentions (déclencheur existant).
- `conversion_annonces_keyli(début date, fin date)` (admin, security
  definer, un an au plus) : lignes (`dimension` total / commune / type,
  `cle`, `visiteurs`, `intentions`, `contacts`).
- `performance_mes_annonces_keyli(jours)` (authenticated, annonces non
  archivées de l'appelant, 7 à 90 jours) : statistiques et critères de
  qualité (`nb_photos`, `a_description`, `a_quartier`, `a_surface`,
  `a_pieces`, `a_position` — booléen seulement, la position reste illisible
  par le client —, `annonceur_verifie`).
- `annonces_similaires_keyli(annonce, limite)` (anon et authenticated,
  security invoker : règle de lecture publique des annonces appliquée,
  8 au plus).
Définitions : visiteurs et intentions = couples distincts (session,
annonce) ; contacts = premier message d'un utilisateur à l'annonceur pour
une annonce, daté sur la période.
Tests : `supabase/tests/conversion_annonces_keyli.test.sql` (13 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-11-07) — aide et support (Sprint 7)
Migration `20261114120000_support_visiteurs_keyli.sql`, détail :
`docs/MODULES/ouverture-grand-public.md`. Les comptes connectés gardent
`feedback_keyli` ; cette table sert aux visiteurs sans compte.
- `demandes_support_keyli` : `id`, `user_id` (→ auth.users, set null ;
  rempli si l'expéditeur était connecté), `email` (format, ≤ 254,
  minuscules), `nom` 1-80, `sujet` CHECK in (`compte`, `annonce`,
  `verification`, `paiement`, `partenariat`, `autre`), `message` 10-2 000,
  `statut` CHECK in (`nouvelle`, `en_cours`, `traitee`, `classee`) défaut
  `nouvelle`, `note_admin` ≤ 2 000, `created_at`, `updated_at`
  (`set_updated_at_keyli`). Index `idx_demandes_support_statut (statut,
  created_at)`, `idx_demandes_support_email (email, created_at desc)`.
- RLS : lecture et mise à jour (`statut`, `note_admin` seulement) réservées
  aux admins ; aucune insertion directe. Écriture uniquement par
  `envoyer_demande_support_keyli(email, nom, sujet, message)` (anon et
  authenticated, security definer) : 3 demandes par heure et par adresse,
  200 par heure au total.
Tests : `supabase/tests/support_visiteurs_keyli.test.sql` (14 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-11-07) — stabilisation du pilote (Sprint 6)
Migration `20261113120000_stabilisation_pilote_keyli.sql`, détail :
`docs/MODULES/stabilisation.md`.
- `relances_keyli` : `id`, `user_id` (→ auth.users, cascade), `etape`
  CHECK in (`documents`, `document_rejete`, `annonce`), `palier` CHECK in
  (3, 7), `created_at` ; UNIQUE `(user_id, etape, palier)`. RLS : lecture
  admin ; écriture par `relancer_annonceurs_keyli()` (security definer,
  pg_cron `keyli-relances-annonceurs`, 9 h chaque jour).
- `notifications_keyli.type` : nouveau type `relance_demarrage` (cloche et
  email, `notification_par_email_keyli`).
- `suivi_pilote_keyli()` : 4 colonnes de plus — `documents_en_attente`,
  `documents_en_retard` (plus de 48 h), `delai_moyen_heures` (30 jours),
  `relances_7j`.
- `erreurs_client_keyli` : `id`, `user_id` (→ auth.users, set null),
  `page` ≤ 300, `message` ≤ 500, `code` ≤ 50, `navigateur` ≤ 200,
  `created_at` ; index `idx_erreurs_client_date (created_at desc)`. RLS :
  lecture admin ; écriture uniquement par `journaliser_erreur_keyli(page,
  message, code, navigateur)` (anon et authenticated, 30 par heure par
  compte, 500 par heure pour les visiteurs, emails et numéros masqués).
  Lecture : `erreurs_recentes_keyli(jours)` (admin). Purge à 90 jours :
  `purger_erreurs_client_keyli()`, pg_cron `keyli-purge-erreurs`.
Tests : `supabase/tests/stabilisation_pilote_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-03) — leads_keyli / visits_keyli
Créées le 2026-10-03 (migration `20261003120000_leads_visites_keyli.sql`), avec
les enums `lead_stage_keyli` et `visit_status_keyli`. Colonnes et index du
schéma de référence, plus :
- **Lead automatique** au premier message d'un chercheur au sujet d'une
  annonce (trigger `creer_lead_au_contact_keyli` sur `messages_keyli`) ; un
  seul lead par chercheur et par annonce (index unique partiel
  `uq_leads_keyli_contact_annonce`).
- **`owner_id` recopié de l'annonce** par le trigger `coherence_lead_keyli`
  (jamais saisi par le client) ; `agent_id` doit appartenir à ce compte.
- CHECK : un lead a un contact identifié (`contact_user_id` ou
  `contact_nom`) ; une visite a un visiteur identifié.
- Lead manuel : contact hors plateforme uniquement (`contact_user_id` non
  saisissable par le client).
- Visite : sur l'une de ses annonces ; lead éventuel du même bien ; visiteur
  avec compte = quelqu'un qui a écrit au propriétaire sur ce bien.
- **Aucune suppression** de lead ni de visite (visite annulée conservée).
- Lecture : le propriétaire/agence ses leads et visites ; l'admin tout ; le
  chercheur ne voit pas l'état commercial de son contact.
Tests : `supabase/tests/leads_visites_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-02) — module admin
Migrations `20261002180000_admin_fondations_keyli.sql` et
`20261002190000_admin_backoffice_keyli.sql`. Décisions du porteur de projet :
- **Actions sensibles = fonctions SQL (RPC)** qui vérifient le rôle,
  exécutent l'action et écrivent l'audit dans la même transaction
  (remplacent les Edge Functions prévues pour ces actions). Aucun privilège
  d'écriture directe pour les admins sur les tables sensibles.
  - `admin_reviser_document_keyli(document, decision, notes)` (admin) :
    seulement un document `pending` ; ACD approuvé → `properties_keyli.is_verified` ;
    propriétaire vérifié = extrait_naissance ET cert_residence approuvés ;
    agence vérifiée = registre approuvé (`profiles_keyli.verified`,
    `verification_date`).
  - `admin_traiter_signalement_keyli(report, statut, note)` (admin).
  - `super_admin_changer_role_keyli(user, role)` : nomme / retire les admins ;
    jamais `super_admin` (SQL direct uniquement), jamais son propre rôle ni
    celui d'un super_admin.
  - `super_admin_modifier_forfait_keyli(...)` et
    `super_admin_formule_negociee_keyli(...)` (avant/après dans l'audit).
- Fonctions de rôle `est_admin_keyli()` (admin ou super_admin) et
  `est_super_admin_keyli()`. **Depuis le 2026-11-26** (migration
  `20261126120000_mfa_admin_keyli.sql`) elles exigent en plus une session
  vérifiée par second facteur : `auth.jwt() ->> 'aal' = 'aal2'`. Mot de
  passe seul (aal1) ou jeton sans niveau → aucun pouvoir d'admin. Aucune
  table ni policy modifiée. Détail : `docs/MODULES/admin.md`.
- **`audit_logs_keyli`** (colonnes et index du schéma de référence) : écrit
  uniquement par les fonctions d'action (`journaliser_keyli`, interne) ;
  un admin lit ses propres entrées, le super_admin lit tout ; aucune
  modification ni suppression.
- **Lecture admin** ajoutée sur profils, annonces (archivées comprises),
  médias, agents, documents (+ fichiers du bucket), abonnements,
  transactions, tentatives, mises en ligne, signalements, forfaits
  désactivés. Les messages privés restent inaccessibles à l'admin.
- **Back-office** (colonnes du schéma de référence, enums
  `inscription_status_keyli`, `priority_level_keyli`) — écriture admin directe,
  actions non sensibles :
  - `feedback_keyli` : l'utilisateur envoie et lit ses retours ; l'admin lit
    tout et répond (`status`, `admin_response`).
  - `inscription_pilot_keyli` : formulaire public (visiteurs compris), statut
    et priorité par défaut ; lecture et suivi par l'admin.
  - `onboarding_checklists_keyli` : étapes posées par l'admin, cochées par
    l'utilisateur.
  - `marketing_templates_keyli` : admin uniquement ; `created_by` rempli
    automatiquement (`DEFAULT auth.uid()`, ajout au schéma de référence).
  - `signup_attempts_keyli` : ajout seulement depuis le formulaire
    d'inscription (visiteurs compris), lecture admin ; `completed` côté
    serveur.
- **Registre obligatoire pour publier** (agence) : statut `registre_requis`
  dans `evaluer_publication_keyli`, refus `KY004` dans le trigger de
  publication.
Tests : `supabase/tests/admin_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-02) — messagerie, notation, signalements
Créées le 2026-10-02 (migration `20261002170000_notes_messages_signalements_keyli.sql`),
avec l'enum `report_status_keyli`. Colonnes du schéma de référence, plus :
- `messages_keyli` : CHECK corps non vide et `from_user <> to_user` ; index
  `idx_messages_destinataire_non_lus` (badge) et `idx_messages_fil`.
  Aucun paywall (PRD 11.3) : tout compte connecté écrit. Premier contact =
  au sujet d'une annonce visible, adressé à son propriétaire ; ensuite,
  réponse uniquement à quelqu'un qui nous a déjà écrit sur ce bien (fonction
  `a_recu_message_de_keyli`, qui ne regarde que la boîte de l'appelant —
  nécessaire car une policy ne peut pas interroger sa propre table). En
  pratique toute conversation est rattachée à une annonce. Lecture par les
  deux participants ; seul le destinataire modifie `read` ; un message ne se
  modifie ni ne se supprime.
- `ratings_keyli` : lecture publique ; règle de notation remplacée le
  2026-10-05 (visite effectuée ou lead conclu, voir plus haut) ; l'auteur
  peut revoir note et commentaire. `profiles_keyli.rating_avg` recalculé par le trigger
  `recalculer_note_moyenne_keyli` (décision du 2026-10-02). Index
  `idx_ratings_rated_user`.
- `reports_keyli` : CHECK motif non vide ; un seul signalement `pending`
  par personne et par annonce (index unique partiel) ; index
  `idx_reports_status_date` (file de modération). Le signaleur lit ses
  signalements, le signalé ne les voit pas ; traitement par l'admin (module
  admin).
Tests : `supabase/tests/notes_messages_signalements_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-02) — limite du forfait à la publication
Migration `20261002160000_limite_forfait_publication_keyli.sql`. Contrôle par
**trigger en base** `controler_publication_keyli` (BEFORE INSERT/UPDATE sur
`properties_keyli`) — remplace la détection prévue dans l'Edge Function
`check-subscription-overage`.
- **Comptage** (PRD §11.2) : chaque mise en ligne active à un moment du cycle
  de l'abonnement actif compte ; archivée puis republiée = nouvelle mise en
  ligne. Journal : nouvelle table `property_publications_keyli` (id,
  property_id, owner_id, subscription_id, published_at, unpublished_at,
  hors_forfait, prix_depassement figé, created_at), écrite par trigger
  uniquement, lisible par son propriétaire.
- **Sans abonnement actif** (statut `active` ET dans ses dates) : publication
  refusée — code `KY001`.
- **Au-delà du seuil, forfait avec prix de dépassement** (Propriétaire
  1 500 XOF, Grande Agence 1 000 XOF ou `prix_depassement_negocie`) : refus
  `KY003` tant que l'utilisateur n'a pas mis `accepte_depassement = true`
  sur CETTE publication ; le prix est alors figé dans le journal pour la
  facturation au cycle.
- **Agence Moyenne au-delà de 10** : refus `KY002` (montée de gamme vers
  Grande Agence), même avec accord.
- **Grande Agence avec `montant_depassement_negocie`** : couverte, marquée
  hors forfait sans prix unitaire, sans accord à l'unité.
- Nouvelle colonne `properties_keyli.accepte_depassement BOOLEAN NOT NULL
  DEFAULT false` : accord ponctuel, toujours remis à `false` par le trigger.
- Fonctions : `evaluer_publication_keyli(uuid)` (interne, non exposée) et
  `etat_publication_keyli()` (RPC de l'utilisateur connecté : statut,
  forfait, seuil, mises en ligne du cycle, prix du prochain dépassement)
  — source unique pour le trigger et l'écran.
- Verrou consultatif par compte : deux publications simultanées ne
  dépassent pas le seuil ensemble.
Reste hors base : facturation effective des dépassements au cycle et
recommandation après 2 mois consécutifs (Edge Function, avec Paystack).
Tests : `supabase/tests/limite_forfait_publication_keyli.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-02) — abonnements, transactions, tentatives de paiement
Créées le 2026-10-02 (migration `20261002150000_abonnements_keyli.sql`), avec
les enums `subscription_status_keyli` et `transaction_status_keyli`. Écarts
avec le schéma de référence (décisions du porteur de projet) :
- `subscriptions_keyli` : **formule personnalisée Grande Agence** —
  `prix_depassement_negocie DECIMAL(10,2)` (prix par annonce au-delà de 30),
  `montant_depassement_negocie DECIMAL(10,2)` (forfait mensuel au-delà de 30),
  `conditions_negociees TEXT` ; tous facultatifs, réservés au forfait
  `grande_agence`, négociés avec le super_admin.
- **Un seul abonnement actif par compte** : index unique partiel
  `uq_subscriptions_keyli_un_actif`. CHECK `end_date > start_date`.
- `payment_attempts_keyli` : `plan_type TEXT` remplacé par
  `plan_id UUID → plans_keyli` ; `status` contrôlé (`initiated`, `success`,
  `failed`, `abandoned`).
- `transactions_keyli` : `paystack_ref` unique (webhook rejoué sans doublon).
Garde-fous (trigger `validate_subscription_keyli`, valables même pour les
écritures serveur) : abonnement réservé aux rôles `owner`/`agency` ; une
agence ne prend jamais le forfait Propriétaire ; souscription uniquement à un
forfait actif ; formule négociée seulement en Grande Agence.
Accès : chacun lit ses abonnements, transactions et tentatives ; **aucune
écriture côté client** (Edge Functions Paystack et admin uniquement). Un
abonné lit son forfait même désactivé depuis (policy ajoutée sur
`plans_keyli`).
Tests : `supabase/tests/abonnements_keyli_rls.test.sql`.

## ⚠️ DÉCISIONS ACTÉES (2026-10-23) — paiement Paystack (mode test d'abord)
Migration `20261023120000_paiements_paystack_keyli.sql` ; compte Paystack
Côte d'Ivoire en **XOF** (montant envoyé ×100, comme toute devise Paystack).
- Index unique `uq_payment_attempts_keyli_reference` sur
  `payment_attempts_keyli(paystack_reference)`.
- `initier_paiement_keyli(p_plan)` (RPC, utilisateur connecté) : rôle
  owner/agency, compte actif, forfait actif, agence ≠ Propriétaire ; génère
  la référence `KEYLI-<uuid>` et crée la tentative `initiated` au prix de
  `plans_keyli` — **le montant ne vient jamais du client**.
- `confirmer_paiement_keyli(ref, montant_subunit, devise, paystack_id)`
  (serveur uniquement, `service_role`) : idempotent (webhook rejoué = sans
  effet), refuse un montant ou une devise inattendus (23514).
  - **Renouvellement** (même forfait, abonnement en cours) : `end_date + 1 mois`
    — les jours restants sont conservés.
  - **Changement de forfait** : immédiat, l'ancien passe `canceled`, nouveau
    cycle d'un mois à partir du paiement, **sans prorata**.
  - Crée la transaction `completed` (`paystack_ref` unique).
- `echec_paiement_keyli(ref, message)` (serveur) : tentative `failed`.
- Edge Functions : `handle-paystack-payment` (démarre le paiement),
  `verify-paystack-payment` (retour du navigateur, interroge Paystack),
  `paystack-webhook` (`verify_jwt = false`, signature HMAC SHA512
  `x-paystack-signature` vérifiée). Secrets : `PAYSTACK_SECRET_KEY`,
  `KEYLI_APP_URL` (Dashboard → Edge Functions → Secrets, jamais dans `.env`).
Tests : `supabase/tests/paiements_paystack_keyli.test.sql` (20 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-10-25) — expiration des abonnements
Migration `20261025120000_expiration_abonnements_keyli.sql`. Décisions du
porteur : annonces **masquées** (pas archivées) à l'échéance, **aucun délai
de grâce**, rappels **J-7 et J-1**, tâche **SQL pg_cron** (pas d'Edge
Function ; l'email viendra avec le fournisseur).
- `abonnement_en_cours_keyli(user)` : abonnement `active` et
  `start_date <= now() < end_date`. Ajoutée à la policy « Lecture publique
  des annonces publiées » de `properties_keyli` (avec `compte_actif_keyli`) :
  masquage exact à l'échéance, réapparition au renouvellement, médias
  masqués avec. Le propriétaire voit toujours ses annonces.
- `subscriptions_keyli.rappel_j7_pour` / `rappel_j1_pour` : échéance déjà
  rappelée ; un renouvellement (nouvel `end_date`) réarme les rappels.
- `traiter_echeances_abonnements_keyli()` (serveur seul) : expire les
  abonnements échus (`expired` + notification `abonnement_expire`), puis
  rappels J-1 et J-7 (notification `abonnement_rappel`). Rejouable sans
  doublon. pg_cron `keyli-echeances-abonnements`, `5 * * * *`.
- Index `idx_subscriptions_keyli_actifs_echeance (end_date) WHERE active`.
- `validate_subscription_keyli` : contrôles de rôle et de forfait actif
  limités à la souscription (création, changement de compte ou de forfait),
  pour qu'une expiration n'échoue pas si le rôle du compte a changé depuis.
Tests : `supabase/tests/expiration_abonnements_keyli.test.sql` (18 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-10-26) — facturation des dépassements
Migration `20261026120000_facturation_depassements_keyli.sql`. Décisions du
porteur : dépassement **mensuel** ; payé **avec le prochain paiement** du
forfait (impayé reporté) ; montant négocié Grande Agence dû **seulement si
le cycle dépasse 30** ; recommandation à 2 mois par **notification in-app**.
- **Correction du comptage** : le seuil se compte sur le **cycle mensuel**
  en cours (`cycle_abonnement_keyli(start, end, instant)` : mois successifs
  depuis `start_date`, bornés par `end_date`) et non plus sur toute la durée
  de l'abonnement, qu'un renouvellement prolonge. `evaluer_publication_keyli`
  et `controler_publication_keyli` redéfinies (registre KY004 conservé,
  message KY003 : coût mensuel).
- `publications_periode_keyli(owner, debut, fin)` (interne) : mises en
  ligne actives à un moment de la période.
- Nouvelle table **`depassements_cycle_keyli`** : id, subscription_id,
  user_id, cycle_debut, cycle_fin, nb_publications, seuil, nb_depassement,
  prix_unitaire, montant, en_depassement, statut (`neant`/`a_payer`/`paye`),
  tentative_id → payment_attempts_keyli, transaction_id →
  transactions_keyli, created_at ; unique (subscription_id, cycle_debut).
  Lecture par son titulaire, écriture serveur uniquement.
- `payment_attempts_keyli.montant_depassements` : part du paiement
  consacrée aux dépassements (`amount` = forfait + dépassements).
- `cloturer_cycles_keyli()` (serveur, pg_cron `keyli-cloture-cycles`,
  `10 * * * *`) : clôture des cycles terminés, notifications
  `depassement_cycle` et `recommandation_forfait`.
- `initier_paiement_keyli` renvoie aussi `montant_forfait` et
  `montant_depassements` ; elle rattache au paiement les dépassements
  impayés (sauf ceux d'un autre paiement lancé il y a moins de 2 h).
  `confirmer_paiement_keyli` les marque payés ; l'abonnement garde le prix
  du forfait seul ; un abonnement remplacé est clôturé à la date du
  changement (`end_date = now()`), son dernier cycle partiel devient
  facturable ; un abonnement échu non traité passe `expired`.
Tests : `supabase/tests/facturation_depassements_keyli.test.sql` (27 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-10-27) — avantages / proximités et publication
Migration `20261027120000_avantages_publication_keyli.sql`. Le PRD exige
avantages/proximités (création d'annonce, filtres « Must ») ; le schéma de
référence n'avait aucune colonne. Décision du porteur : **liste fermée**.
- **`avantages_keyli`** : id, code unique, libelle, categorie
  (`equipement` | `proximite`), ordre, actif, created_at — 19 valeurs de
  départ (climatisation, parking, gardien, groupe électrogène, forage…;
  école, marché, pharmacie, transport…). Lecture publique des actifs,
  aucune écriture client.
- **`property_avantages_keyli`** : (property_id, avantage_id) clé primaire,
  created_at ; index `(avantage_id, property_id)` pour le filtre de
  recherche. Lecture si l'annonce est visible ; ajout/retrait par le
  propriétaire de l'annonce (compte actif).
- **`publier_annonce_keyli(...)`** (SECURITY INVOKER) : annonce + avantages
  en une transaction ; contrôles titre, prix > 0, point GPS valide,
  avantages connus ; forfait et droits contrôlés par la RLS et le trigger
  existants.
- Photos : voir « Photos des annonces » ci-dessous (2026-11-01). Point GPS : carte (Google Maps depuis le 2026-10-31) + « ma position ».
Tests : `supabase/tests/avantages_publication_keyli.test.sql` (18 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-11-06) — parcours de démarrage et retours
Migration `20261111120000_demarrage_retours_keyli.sql` (détail
`docs/MODULES/demarrage-retours.md`).
- **`feedback_keyli`** : contraintes (NOT VALID) type obligatoire, sujet
  3-120, message 10-2 000, réponse ≤ 2 000 ; index `(user_id, created_at
  desc)` ; déclencheur `trg_feedback_keyli_limite` (5 retours / 24 h,
  statut forcé à `pending`) ; déclencheur `trg_feedback_keyli_reponse`
  (notification à l'auteur quand `admin_response` change).
- **`notifications_keyli.type`** : + `retour_repondu` (envoyé aussi par
  email : `notification_par_email_keyli` mise à jour).
- Fonction `etapes_demarrage_keyli()` (authenticated) : étapes du parcours
  calculées d'après les données de l'appelant.
Tests : `supabase/tests/demarrage_retours_keyli.test.sql` (16 tests, 699 au
total).

## ⚠️ DÉCISIONS ACTÉES (2026-11-14) — pilote national
Migration `20261120120000_pilote_national_keyli.sql`, tests
`pilote_national_keyli.test.sql` (16). Décisions du porteur :
`docs/PRD_REGLES.md` « PILOTE NATIONAL ».
- `communes_keyli.ville` (text, défaut 'Abidjan') : + Bouaké, San-Pédro,
  Yamoussoukro (une commune = la ville), chacune avec un quartier
  « <Ville> Centre » provisoire (liste fermée, enrichie par l'équipe).
  **+ Korhogo et Daloa** (2026-11-15, même principe) : migration
  `20261121120000_villes_korhogo_daloa_keyli.sql`, tests
  `villes_korhogo_daloa_keyli.test.sql` (5).
- `properties_keyli.city` : **imposée par la base** depuis le quartier
  (trigger `trg_properties_keyli_ville`, `ville_annonce_keyli`) ; saisie
  libre seulement sans quartier. Plus de « Abidjan » écrit en dur.
- `pilote_gratuite_keyli` (une ligne : `debut`, `fin` exclue, `plafond`) :
  1er décembre 2026 → 1er janvier 2028, 500 annonces (2026-12-19 ; avant :
  1er mars 2027, 30 annonces). Lecture publique,
  aucune écriture client (RLS + droits).
- `property_publications_keyli.gratuite_pilote` : mise en ligne gratuite,
  **jamais comptée dans un forfait** (`publications_periode_keyli`), même
  si l'annonce reste en ligne après le pilote (option A).
- `evaluer_publication_keyli` : + statuts `gratuite_pilote` (plafond non
  atteint, abonnement ou non) et `plafond_pilote` (plafond atteint sans
  abonnement → refus `KY005` dans `controler_publication_keyli`) ; plafond
  atteint avec abonnement : règles du forfait. Registre de commerce d'une
  agence toujours exigé. Les tests de forfaits neutralisent la gratuité
  (`update pilote_gratuite_keyli set fin = debut`).

## ⚠️ DÉCISIONS ACTÉES (2026-12-19) — équipe et gratuité jusqu'au 31/12/2027
**Équipe** — migration `20261219120000_personnel_keyli.sql`, tests
`personnel_keyli.test.sql` (24).
- `personnel_keyli` : fiche d'une personne de l'équipe (prenom, nom,
  telephone, email unique, categorie `terrain` | `personnel` | `admin`,
  fonction, villes, statut `actif` | `pause` | `parti`, date_entree, note,
  `user_id` du compte relié, `role_avant` rendu au retrait de l'accès).
  Lecture super_admin seulement, aucune écriture directe.
- `equipe_keyli()` : fiches + comptes admin sans fiche.
- `super_admin_enregistrer_personnel_keyli`,
  `super_admin_donner_acces_admin_keyli` (compte existant, email confirmé),
  `super_admin_retirer_acces_admin_keyli`,
  `super_admin_statut_personnel_keyli` (pause ou départ = accès retiré).
  Toutes journalisées (`entity_type = 'personnel'`), sans coordonnées.

**Accès à la console par niveau** — migration
`20261220120000_acces_console_keyli.sql`, tests `acces_console_keyli.test.sql`
(44). Niveaux : `docs/ROLES.md`. Aucune table nouvelle.
- `mon_acces_console_keyli()` (niveau et villes), `est_verificateur_keyli()`,
  `est_support_keyli()`, `peut_verifier_document_keyli(id)`,
  `peut_ouvrir_fichier_verification_keyli(chemin)` (stockage).
- `auteurs_retours_keyli(ids)` : auteurs des retours sans ouvrir les profils.
- `journal_equipe_keyli(limite)` : journal complet, super_admin.
- Paiements, tentatives, transactions et erreurs techniques : passés de admin à
  super_admin ; `admin_indicateurs_keyli().encaisse_30j` est nul pour un admin.
- Déclencheurs `trg_demandes_support_journal` et `trg_feedback_keyli_journal` :
  chaque suivi est journalisé.

**Gratuité** — migration `20261219130000_gratuite_pilote_2027_keyli.sql`.
- Fin au 31 décembre 2027 inclus ; plafond porté de 30 à 500 (anti-abus).
- **Correction** : la lecture publique exigeait un abonnement payé, donc
  une annonce gratuite restait invisible des visiteurs.
  `abonnement_en_cours_keyli` est vraie pour tous pendant la gratuité ;
  `annonce_gratuite_en_ligne_keyli(property)` garde visibles ensuite les
  annonces publiées gratuitement (option A).

## ⚠️ DÉCISIONS ACTÉES (2026-11-21) — accueil mobile par catégories
Migration `20261123120000_terrains_categories_keyli.sql`. L'accueil des apps
mobiles propose des cartes de catégories (à la manière de Booking) au lieu
du catalogue ; liste commune web/mobile : `src/partage/lib/categories.ts`.
- `property_type_keyli` : nouvelle valeur `terrain` (carte « Terrains »,
  en vente). Un terrain n'a ni pièces, ni salles de bain, ni meublé, ni
  séjour à la nuit : les formulaires web et mobile masquent ces champs
  (`estTerrain`, `src/partage/lib/validation.ts`). La base n'impose pas
  encore cette règle (`publier_annonce_keyli` inchangée) — à ajouter si une
  annonce incohérente apparaît.
- `rechercher_annonces_keyli` : paramètre `p_types property_type_keyli[]`
  (au moins un de ces types ; vide ou null : tous), cumulé avec `p_type`.
  Sert la carte « Hôtels & auberges ». Les alertes (`search_alerts_keyli`)
  ne retiennent qu'un type : le bouton « Créer une alerte » est masqué sur
  une recherche multi-types.
- Tests : `supabase/tests/terrains_categories_keyli.test.sql`.
- Plus tard : restaurants partenaires (nouvelle entité, schéma à définir).

## ⚠️ DÉCISIONS ACTÉES (2026-11-19) — conformité des boutiques (Sprint 20)
Migration `20261122120000_conformite_stores_keyli.sql` (détail :
MODULES/conformite.md). Exigences Google Play / App Store : suppression du
compte depuis l'app, blocage et signalement d'un utilisateur.
- `profiles_keyli.compte_supprime_le timestamptz` : date de suppression
  (null tant que le compte existe). Depuis le 2026-11-24, le compte de
  connexion (`auth.users`) est supprimé « en douceur » par la fonction
  `supprimer-compte` (`admin.deleteUser(id, true)` : ligne gardée pour les
  paiements, email masqué, identités Google/Apple effacées, sessions
  fermées) au lieu d'être banni — un bannissement empêchait le même
  identifiant Apple/Google de recréer un compte. Comptes supprimés avant :
  `scripts/finaliser-suppressions.mjs` (lancé par le porteur). Côté app,
  un profil avec `compte_supprime_le` ferme la session locale (`useProfil`).
- `blocages_keyli(bloqueur_id, bloque_id, created_at)` : clé primaire sur
  la paire, `check` pas soi-même, index `idx_blocages_bloque`. RLS : chacun
  lit, pose et retire ses propres blocages ; la personne bloquée ne voit
  rien.
- `bloque_entre_keyli(a, b)` (security definer) + policy restrictive
  « Pas de message entre utilisateurs bloqués » sur `messages_keyli` : un
  blocage coupe l'échange dans les deux sens.
- `mes_blocages_keyli()` : `table(bloque_id, nom, photo_url, bloque_le)`.
- `reports_keyli.reported_user_id` (FK `auth.users`) : signalement d'un
  utilisateur, permis seulement envers quelqu'un qui vous a écrit. Index
  unique « en attente » recréé sur `(reporter_id, property_id,
  reported_user_id) nulls not distinct`. `admin_file_signalements_keyli` :
  `annonceur = coalesce(p.owner_id, r.reported_user_id)`.
- `supprimer_compte_keyli(p_user)` (security definer, **service_role
  seulement** — appelée par la fonction Edge `supprimer-compte`) : refus
  pour admin / super_admin, idempotente ; annule les séjours à venir
  (l'autre partie est notifiée), archive les annonces, efface messages,
  avis, favoris, alertes, notifications, appareils push, documents,
  checklists, signalements faits et blocages ; leads et visites gardent
  une mention « Compte supprimé » (contrainte « contact identifié ») ;
  profil anonymisé (`supprime-<id>@keyli.invalid`), suspendu sans fin ;
  entrée `audit_logs_keyli` `suppression_compte`. Conservés : transactions
  et abonnements (obligations comptables), réservations passées.

## ⚠️ DÉCISIONS ACTÉES (2026-11-14) — recherche par rayon
Migration `20261119120000_recherche_rayon_keyli.sql` (détail :
MODULES/geolocalisation.md).
- `annonces_autour_keyli(p_lat, p_lng, p_rayon_km)` (anon, authenticated ;
  security definer) : `table(id uuid, distance_km numeric)`, jamais de
  position. Présélection GiST sur `geolocation` (+ 700 m), filtre et
  distance sur `position_approchee_keyli` ; rayon borné 0,5–20 km ;
  distance arrondie au demi-km, 0,5 au minimum.
- `rechercher_annonces_keyli` : + `p_lat`, `p_lng`, `p_rayon_km` (défaut
  null) et colonne `distance_km` (avant `total`). Avec un rayon,
  `p_commune` et `p_quartier` sont ignorés ; tri : à critère égal, les
  plus proches d'abord. L'ancienne signature à 16 arguments est supprimée.

## ⚠️ DÉCISIONS ACTÉES (2026-11-04) — carte du catalogue, position protégée
Migration `20261110120000_carte_annonces_keyli.sql`. Décision du porteur :
la carte publique montre une zone approximative, jamais la position exacte.
- **`properties_keyli.geolocation` n'est plus lisible par le client**
  (anon et authenticated) : le droit de lecture est accordé colonne par
  colonne, toutes sauf `geolocation`. Avant, le droit portait sur toute la
  table : le point GPS exact de chaque annonce publiée était lisible par
  l'API. ⚠️ **Toute nouvelle colonne de `properties_keyli` doit être
  ajoutée à ce `grant select (...)`** pour être lisible ; un
  `select('*')` sur la table échoue côté client.
- `position_approchee_keyli(id, geo)` (interne, non appelable par le
  client) : arrondi dans une case de 0,004° (≈ 445 m) + décalage stable
  propre à l'annonce (pas de superposition, pas de moyenne possible).
- `positions_annonces_keyli(p_ids uuid[])` (anon, authenticated ; security
  definer) : positions approximatives de 50 annonces publiées au plus.
- `recommandations_keyli` réécrite avec des colonnes nommées (elle lisait
  `p.*`) ; `mes_alertes_keyli` passe en security definer (elle passe la
  ligne entière à `annonce_correspond_alerte_keyli`, rayon compris ; ne
  lit que les alertes de l'appelant et des annonces publiques).
Tests : `supabase/tests/carte_annonces_keyli.test.sql` (9 tests) ;
`properties_keyli_rls` (la recherche par rayon depuis le client est
remplacée par le refus de lire la position) et `avantages_publication`
ajustés. 683 tests au total.

## ⚠️ DÉCISIONS ACTÉES (2026-11-04) — acceptation des CGU
Migration `20261109120000_acceptation_cgu_keyli.sql` (détail
`docs/MODULES/juridique.md`).
- **`profiles_keyli`** : `cgu_version TEXT` (version acceptée, date de
  publication ; NULL = jamais acceptées), `cgu_acceptees_at TIMESTAMPTZ`.
  Aucun droit d'écriture direct.
- Fonctions : `version_cgu_keyli()` (version en vigueur, anon et
  authenticated), déclencheur `trg_cgu_a_inscription` →
  `cgu_a_inscription_keyli()` (BEFORE INSERT sur `profiles_keyli`, lit
  `raw_user_meta_data->>'cgu_version'`), `accepter_cgu_keyli(p_version)`
  (authenticated ; 42501 non connecté, 22023 version périmée).
Tests : `supabase/tests/acceptation_cgu_keyli.test.sql` (9 tests, 674 au
total).

## ⚠️ DÉCISIONS ACTÉES (2026-11-12) — notifications push mobiles (Sprint 17)
Migration `20261118120000_notifications_push_keyli.sql` (détail
`docs/MODULES/mobile.md`, section Sprint 17). Envoi direct par Apple (APNs)
et Google (FCM), choix du porteur du 2026-11-11.
- **`appareils_push_keyli`** (nouvelle) : id, user_id, jeton (UNIQUE, 20 à
  4 096 caractères), plateforme (`ios` | `android`), environnement
  (`production` | `sandbox`), created_at, derniere_vue. RLS : lecture et
  retrait de ses propres appareils ; écriture par
  `enregistrer_appareil_push_keyli(p_jeton, p_plateforme, p_environnement)`
  (authenticated ; un jeton repris par un autre compte change de
  propriétaire). Un compte peut avoir plusieurs téléphones : tous sont
  notifiés.
- **`pushs_sortants_keyli`** (nouvelle) : même modèle que
  `emails_sortants_keyli` (categorie, notification_id, type, property_id,
  expediteur_id, statut, tentatives, erreur, envoyer_apres, envoye_at,
  created_at, updated_at). RLS : lecture admin seulement.
- Fonctions : `notification_par_push_keyli` (mêmes types que les emails,
  sauf `relance_demarrage`), déclencheurs `file_push_notification_keyli` /
  `file_push_message_keyli` (seulement si le destinataire a un appareil ;
  message immédiat, un push par conversation en attente),
  `prendre_pushs_keyli`, `terminer_push_keyli` (nouvel essai 2, 4, 6, 8 min,
  abandon à 5), `retirer_jetons_push_keyli` (service_role),
  `declencher_envoi_pushs_keyli` (pg_cron `keyli-envoi-pushs`, mêmes
  valeurs Vault que les emails).
Tests : `supabase/tests/notifications_push_keyli.test.sql` (23 tests, 823
au total).

## ⚠️ DÉCISIONS ACTÉES (2026-11-02) — emails de notification
Migration `20261107120000_emails_notifications_keyli.sql` (détail
`docs/MODULES/emails.md`).
- **`profiles_keyli`** : `emails_notifications BOOLEAN NOT NULL DEFAULT
  true` (modifiable par l'utilisateur, droit par colonne),
  `jeton_desinscription UUID NOT NULL UNIQUE DEFAULT gen_random_uuid()`
  (non modifiable).
- **`emails_sortants_keyli`** (nouvelle) : id, user_id, categorie
  (`notification` | `message`), notification_id, type, property_id,
  expediteur_id, statut (`en_attente`, `en_cours`, `envoye`, `ignore`,
  `echec`), tentatives, erreur, envoyer_apres, envoye_at, created_at,
  updated_at. RLS : lecture admin seulement, aucune écriture directe.
  Index : à envoyer (partiel `en_attente`), conversation, notification.
- Fonctions : `notification_par_email_keyli`, `email_de_service_keyli`,
  déclencheurs `file_email_notification_keyli` /
  `file_email_message_keyli`, `prendre_emails_keyli` et
  `terminer_email_keyli` (service_role uniquement),
  `desinscrire_emails_keyli` (anon), `declencher_envoi_emails_keyli`
  (pg_cron `keyli-envoi-emails`, chaque minute ; adresse et clé anon lues
  dans Vault : `keyli_url_projet`, `keyli_cle_anon`).
- Extension `pg_net` activée.
Tests : `supabase/tests/emails_notifications_keyli.test.sql` (27 tests,
665 au total).

## ⚠️ DÉCISIONS ACTÉES (2026-11-01) — séjours courts et réservations
Migration `20261106120000_reservations_sejours_keyli.sql` (amendement PRD
§5.2, détail `docs/MODULES/reservations.md`).
- **`properties_keyli`** : `sejour_court BOOLEAN NOT NULL DEFAULT false`,
  `nuits_min INTEGER NOT NULL DEFAULT 1` (1 à 90), `voyageurs_max INTEGER`
  (1 à 50, logements entiers). CHECK : séjour court ⇒ `a_louer` ; hôtel ou
  auberge à louer ⇒ séjour court. Pour un séjour court, `price` = prix par
  nuit (hôtel : chambre active la moins chère, tenu par trigger
  `sync_prix_hotel_keyli`). Index partiel `idx_properties_sejour`.
- **`types_chambres_keyli`** (nouvelle) : id, property_id (cascade), nom,
  description, quantite (1-500), prix_nuit (> 0), voyageurs_max (1-20),
  actif, created_at, updated_at. Hôtels/auberges uniquement (trigger
  `coherence_type_chambre_keyli`). RLS : lecture publique des chambres
  actives d'annonces publiées ; le propriétaire lit, ajoute, modifie ; pas
  de suppression (désactiver).
- **`reservations_keyli`** (nouvelle) + enum **`reservation_status_keyli`**
  (`demandee`, `acceptee`, `refusee`, `annulee`) : property_id, chambre_id
  (NULL = logement entier), voyageur_id, owner_id (recopié de l'annonce),
  date_arrivee, date_depart, nuits (générée), voyageurs, nb_chambres,
  prix_nuit et montant_total (figés par la base), statut, message, motif,
  annulee_par, repondu_at, horodatages. CHECK départ > arrivée ; logement
  entier ⇒ 1 « chambre ». RLS : lecture voyageur / hôte / admin ; **aucune
  écriture directe** (pas de droit INSERT/UPDATE/DELETE).
  Index : occupation (partiel `acceptee`), voyageur, hôte.
- Fonctions : `occupation_sejour_keyli` (SECURITY DEFINER, nombres
  seulement), `nuits_completes_keyli`, `devis_sejour_keyli`,
  `demander_reservation_keyli`, `repondre_reservation_keyli`,
  `annuler_reservation_keyli`, `est_hotelier_keyli`.
- `publier_annonce_keyli` : + `p_sejour_court`, `p_nuits_min`,
  `p_voyageurs_max` (ancienne signature supprimée).
- `rechercher_annonces_keyli` : + `p_sejour`, `p_arrivee`, `p_depart`,
  `p_voyageurs` ; renvoie `sejour_court`, `nuits_min` (ancienne version
  supprimée).
- Notifications : types `reservation_demandee`, `reservation_acceptee`,
  `reservation_refusee`, `reservation_annulee`.
- La demande insère aussi un message (voyageur → hôte) dans
  `messages_keyli`.
Tests : `supabase/tests/reservations_sejours_keyli.test.sql` (35 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-11-01) — photos des annonces
Migration `20261105120000_photos_annonces_keyli.sql` (détail :
`docs/MODULES/photos.md`). Décisions du porteur : **1 à 10 photos** par
annonce ; gestion à la publication puis depuis « Mes annonces ».
- **`cloudinary_cloud_keyli()`** : nom (public) du compte Cloudinary de
  Keyli, fixé en SQL.
- **`url_photo_keyli_valide(url, compte)`** : seules les adresses
  `https://res.cloudinary.com/<compte Keyli>/image/upload/[v…/]keyli/annonces/<compte>/<uuid>.(jpg|jpeg|png|webp)`
  sont acceptées.
- **`property_media_keyli`** : la policy « for all » d'origine est
  remplacée par quatre policies (lecture de ses médias, ajout de photos
  Keyli de son dossier sur ses annonces, réordonnancement, retrait).
- **Trigger `limites_photos_keyli`** (avant insertion / suppression,
  annonce verrouillée) : 10 photos au plus ; la dernière photo d'une
  annonce ne se retire pas.
- **`publier_annonce_keyli`** : nouveau paramètre obligatoire `p_photos
  text[]` (8e position, après la longitude) — 1 à 10 adresses distinctes et
  valides, enregistrées dans l'ordre (la première devient
  `main_image_url`). L'ancienne signature est supprimée.
- **`ordonner_photos_keyli(p_property, p_ids)`** (SECURITY INVOKER) :
  nouvel ordre complet en une seule écriture (des mises à jour séparées en
  parallèle laissaient `main_image_url` sur un état intermédiaire).
Tests : `supabase/tests/photos_annonces_keyli.test.sql` (20 tests) ;
`avantages_publication_keyli` et `properties_keyli_rls` adaptés.

## ⚠️ DÉCISIONS ACTÉES (2026-10-28) — recherche d'annonces
Migration `20261028120000_recherche_annonces_keyli.sql`. Décisions du
porteur : tri par défaut **vérifiées d'abord** ; filtres d'abord, carte et
rayon plus tard (carte Google Maps) ; contact par la **messagerie Keyli seule**
(téléphone jamais exposé, cohérent avec `profils_publics_keyli`).
- `rechercher_annonces_keyli(...)` (SECURITY INVOKER, anon et
  authenticated) : filtres, tri (`pertinence` | `recent` | `prix_croissant`
  | `prix_decroissant`), pagination plafonnée à 50, `total` par fenêtre.
- Index `idx_properties_publiees_tri (is_verified desc, created_at desc)
  WHERE archived_at IS NULL`.
Tests : `supabase/tests/recherche_annonces_keyli.test.sql` (16 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-10-29) — messagerie
Migration `20261029120000_messagerie_keyli.sql`. Décision du porteur :
nouveaux messages en **temps réel** (Supabase Realtime), actualisation
périodique en filet de sécurité.
- `mes_conversations_keyli()` (SECURITY INVOKER, authenticated) : une ligne
  par (bien, interlocuteur) — titre et image de l'annonce (NULL si elle
  n'est plus visible), nom public et badge de l'interlocuteur, dernier
  message, `envoye_par_moi`, `non_lus`.
- Index `idx_messages_expediteur_date`, `idx_messages_destinataire_date`.
- `messages_keyli` ajoutée à la publication `supabase_realtime`.
- Règles d'envoi, de lecture et d'anti-démarchage inchangées.
Tests : `supabase/tests/messagerie_keyli.test.sql` (11 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-10-30) — visites côté chercheur et avis
Migration `20261030120000_visites_notation_keyli.sql`.
- Policy « Visiteur lit ses visites » ; index `idx_visits_visitor`.
- Trigger `controler_visite_keyli` (BEFORE) : rattache la visite au lead du
  visiteur ; pour le propriétaire : date future à la planification et au
  déplacement, statut forcé à `planifiee`, « effectuée » seulement après
  l'heure, effectuée/annulée définitives.
- Trigger `suivre_visite_keyli` (AFTER) : lead `nouveau` → `visite_planifiee`
  ; notifications du visiteur (`visite_planifiee`, `visite_modifiee`,
  `visite_annulee`, `visite_effectuee`).
- `ratings_keyli.rating` NOT NULL ; contrainte
  `ratings_keyli_commentaire_court` (500 caractères).
- `avis_recus_keyli(p_user, p_limite)` (SECURITY INVOKER, anon et
  authenticated) : note, commentaire, date, nom public de l'auteur, titre
  du bien.
Tests : `supabase/tests/visites_notation_keyli.test.sql` (22 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-10-31) — cloche de notifications
Migration `20261031120000_notifications_temps_reel_keyli.sql` :
`notifications_keyli` ajoutée à la publication `supabase_realtime` (même
choix que la messagerie : temps réel filtré par la RLS + actualisation de
60 s). Règles inchangées : lecture de ses notifications, seule `lue` est
modifiable, création serveur uniquement.
Tests : `supabase/tests/notifications_temps_reel_keyli.test.sql` (6 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-11-01) — back-office admin
Migration `20261101120000_backoffice_admin_keyli.sql`.
- `reports_keyli.motif` (text NOT NULL, défaut `autre`, liste fermée) ;
  `reason` devient la précision facultative (obligatoire pour `autre`,
  ≤ 1 000 caractères — contrainte `reports_keyli_precision`).
- Trigger `notifier_revue_document_keyli` : notifications
  `document_approuve` / `document_rejete`.
- RPC réservées aux admins (`est_admin_keyli`, SECURITY DEFINER, lecture
  seule) : `admin_file_verification_keyli(statut, limite)`,
  `admin_file_signalements_keyli(statut, limite)`, `admin_indicateurs_keyli()`.
- Premier super_admin : promotion manuelle par le porteur (SETUP.md).
Tests : `supabase/tests/backoffice_admin_keyli.test.sql` (19 tests).

## (2026-11-02) — activité quotidienne (admin)
Migration `20261102120000_activite_quotidienne_keyli.sql` :
`admin_activite_quotidienne_keyli(p_jours)` (admin, lecture seule, 7 à 90
jours, série continue, jours d'Abidjan) : inscriptions (hors admins), vues
d'annonces, premiers contacts. Alimente les mini-graphiques de `/admin`.
Tests : `supabase/tests/activite_quotidienne_keyli.test.sql` (5 tests).

## (2026-10-30) — tableaux de bord Propriétaire et Chercheur
Migration `20261103120000_tableaux_de_bord_keyli.sql`, aucune table nouvelle :
- Index `idx_interactions_utilisateur (user_id, interaction_type, created_at
  desc) WHERE user_id IS NOT NULL` (signaux d'un chercheur).
- `preferences_chercheur_keyli()` (SECURITY DEFINER, agrégats de l'appelant
  seulement) : poids par quartier et par type, prix médian par statut, tirés
  des favoris (×3), alertes actives (×2), annonces consultées et quartiers
  recherchés sur 90 jours (×1).
- `recommandations_keyli(p_limite)` (INVOKER) : **score de pertinence**
  validé par le porteur le 2026-10-30 — quartier 40 + type 25 + prix 20
  (plein si à ±25 % du prix médian, nul au-delà de ±60 %) + vérifiée 15 ;
  scores < 30 écartés ; sans aucun signal, annonces récentes sans score.
  Exclut ses propres annonces, ses favoris et les annonces archivées.
- `tableau_bord_proprietaire_keyli(p_jours)` (INVOKER, 7 à 90 jours) : annonces
  en ligne et vérifiées, vues, contacts (personnes distinctes par bien),
  périodes précédentes, série quotidienne des vues.
- `mes_biens_marche_keyli()` (INVOKER) : annonces en ligne et écart au prix
  moyen **fiable** du quartier (`quartiers_tendance_keyli`).
- `mes_alertes_keyli()` (INVOKER) : alertes, nom du quartier/commune,
  annonces correspondantes publiées depuis 7 jours.
- `mes_visites_a_venir_keyli(p_limite)` (INVOKER) : visites planifiées par
  moi ou dont je suis le visiteur, nom public de l'autre partie.
Tests : `supabase/tests/tableaux_de_bord_keyli.test.sql` (18 tests).

## (2026-10-31) — dashboard Agence
Migration `20261104120000_dashboard_agence_keyli.sql`, aucune table nouvelle :
- Index `idx_leads_agent_date (agent_id, created_at) WHERE agent_id IS NOT NULL`.
- `pipeline_leads_keyli()` (INVOKER) : leads en cours et conclus de moins de
  90 jours, nom public du contact (ou nom saisi), bien, agent.
- `tableau_bord_agence_keyli(p_jours)` (INVOKER, 7 à 90 j) : indicateurs du
  propriétaire + leads actifs / reçus / conclus, note moyenne et nombre
  d'avis, annonces en attente de vérification et archivées.
- `performance_equipe_keyli(p_jours)` (INVOKER) : par agent — annonces en
  ligne, leads reçus sur la période, conclus, conversion (% des leads de la
  période aujourd'hui conclus), note moyenne des biens attribués.
- `conseils_agence_keyli()` (INVOKER) : 3 conseils à **règles fixes
  validées par le porteur le 2026-10-31** — prix (annonces à plus de 15 % du
  prix moyen fiable du quartier), opportunité (quartier le plus recherché
  sur 30 j sans annonce de l'agence), réactivité (leads « Nouveau » sans
  réponse depuis plus de 48 h, sinon félicitation).
- Côté écran : l'agence change l'étape et l'agent d'un lead (UPDATE direct,
  RLS « Propriétaire fait avancer ses leads »), ajoute et désactive ses
  agents (policies existantes de `agency_agents_keyli`).
Tests : `supabase/tests/dashboard_agence_keyli.test.sql` (20 tests).

## ⚠️ DÉCISIONS ACTÉES (2026-10-02) — documents_keyli + bucket documents_keyli
Créés le 2026-10-02 (migration `20261002140000_documents_keyli.sql`), avec les
enums `document_type_keyli` et `document_status_keyli`. Colonnes identiques
au schéma de référence ; `file_url` contient le **chemin** de l'objet dans le
bucket privé (`<user_id>/<fichier>`), pas une URL publique. Ajouts :
- Contrainte `documents_keyli_rejet_commente` : un rejet exige un
  `review_notes` non vide (jamais de rejet silencieux).
- Index unique partiel `uq_documents_keyli_en_cours (user_id, doc_type,
  property_id) NULLS NOT DISTINCT WHERE status IN ('pending','approved')` :
  pas de doublon en attente/approuvé (un ACD par bien) ; un rejeté se redépose.
- Index `idx_documents_status_date (status, created_at)` (file admin).
- **Bucket Storage `documents_keyli`** : privé, 5 Mo max, PDF / JPEG / PNG
  (décision du 2026-10-02) — limite appliquée par l'API Storage à chaque
  envoi, prouvée sur le projet distant (6 Mo → EntityTooLarge, .exe →
  InvalidMimeType).
Accès :
- Dépôt pour soi-même : `owner` → acd / extrait_naissance / cert_residence ;
  `agency` → registre ; fichier dans son propre dossier ; bien éventuel lui
  appartenant. Statut forcé à `pending`.
- Lecture de ses propres documents et fichiers uniquement. Aucune
  modification ni suppression côté client (fichier non remplaçable).
- Revue (approbation/rejet, `verified`/`is_verified`, audit) : côté serveur,
  avec le module admin — pas encore implémentée.
Tests : `supabase/tests/documents_keyli_rls.test.sql`.

## ⚠️ DÉCISION ACTÉE — communes_keyli / quartiers_keyli (Option A, normalisation)
`neighborhood` (TEXT libre) remplacé par une hiérarchie fermée à deux
niveaux — corrige à la fois le risque de variantes orthographiques et la
confusion commune/quartier déjà présente dans les maquettes (Cocody =
commune, Riviera/Angré = quartiers de Cocody) :
```sql
CREATE TABLE communes_keyli (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom         TEXT UNIQUE NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE quartiers_keyli (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commune_id   UUID REFERENCES communes_keyli(id) NOT NULL,
  nom          TEXT NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(commune_id, nom)
);

ALTER TABLE properties_keyli
  DROP COLUMN neighborhood,  -- ⚠️ nouveau schéma uniquement, pas de migration de données existantes
  ADD COLUMN quartier_id UUID REFERENCES quartiers_keyli(id);
```
Seed de départ : les 10 communes d'Abidjan + Bingerville/Songon/Anyama
(liste fermée et complète dès le départ) ; quartiers détaillés uniquement
pour Cocody au lancement (Riviera, Angré, II Plateaux, Danga, Cocody Centre),
un quartier générique "`<Commune>` Centre" pour les autres — liste des
quartiers volontairement incomplète, à enrichir par un admin au fil de l'eau.
Voir `reference/schema_cible_reference.sql` pour le seed SQL complet.

Ne jamais laisser un formulaire de publication d'annonce créer un nouveau
quartier à la volée — la liste reste fermée par design (voir
MODULES/quartiers-tendance.md).

**Créées le 2026-10-01** (migration
`20261001130000_communes_quartiers_keyli.sql`, seed inclus : 13 communes,
17 quartiers). Accès : lecture publique (`anon` + `authenticated`) ; aucune
écriture côté client (privilèges retirés) — ajout de quartiers par SQL
direct ou future Edge Function admin. Tests :
`supabase/tests/communes_quartiers_keyli_rls.test.sql`.



## Inscription par numéro mobile (2026-12-12)
Migration `20261212120000_inscription_telephone_keyli.sql` (aucune table ni
policy nouvelle) :
- `profiles_keyli.email` devient **facultatif** : null pour un compte ouvert
  avec un numéro, rempli par `on_auth_user_email_keyli` quand une adresse est
  ajoutée puis confirmée.
- `handle_new_user_keyli()` refuse tout numéro qui n'est pas un mobile
  ivoirien (`225` + 01/05/07 + 8 chiffres) et recopie le numéro vérifié dans
  `profiles_keyli.phone` au format `+225…`.
- `initier_paiement_keyli` refuse (23514) un compte sans email : Paystack
  exige une adresse.
Tests : `supabase/tests/inscription_telephone_keyli.test.sql` (9).

## Appels audio (2026-12-13)
Migration `20261213120000_appels_keyli.sql` — table **`appels_keyli`** :
`id`, `appelant_id`, `appele_id` (→ `auth.users`, cascade), `property_id`
(→ `properties_keyli`, set null), `canal` (unique, `keyli` + id sans tirets,
nom du canal Agora), `statut` (`sonne`, `en_cours`, `termine`, `refuse`,
`manque`, `annule`), `created_at`, `decroche_at`, `fin_at`.
- RLS : lecture par les deux participants seulement ; **aucune écriture
  directe** (insert/update/delete révoqués). Tout passe par
  `lancer_appel_keyli(p_interlocuteur, p_property)`,
  `repondre_appel_keyli(p_appel, p_accepte)` et
  `terminer_appel_keyli(p_appel)` (security definer).
- Règles en base : conversation existante entre les deux (même bien),
  aucun blocage, comptes actifs et non supprimés, 20 appels par heure, un
  seul appel actif par personne ; sonnerie de 45 s puis `manque`, appel en
  cours clos après 2 h (`expirer_appels_keyli()`, appelée par les trois
  fonctions).
- Index : (`appele_id`, `created_at desc`), (`appelant_id`,
  `created_at desc`), index partiel des appels actifs.
- Publication `supabase_realtime` (appel entrant et changements d'état).
- Compte supprimé : ses appels sont effacés (`on_compte_supprime_appels_keyli`).
- Le son n'est jamais stocké : la table ne garde que la trace.
Tests : `supabase/tests/appels_keyli.test.sql` (18).

## Disponibilité des biens (2026-12-22)
Migration `20261222120000_disponibilite_biens_keyli.sql`, détail
`docs/MODULES/disponibilite.md`.
- Enum **`disponibilite_bien_keyli`** (`disponible`, `indisponible`, `vendu`).
- **`properties_keyli`** : `disponibilite` (NOT NULL, défaut `disponible`),
  `disponibilite_depuis TIMESTAMPTZ`. CHECK `properties_keyli_vendu` : vendu
  ⇒ `a_vendre` et `archived_at` renseigné. Lecture accordée (droits par
  colonne), aucune écriture directe.
- **`fermetures_sejour_keyli`** (nouvelle) : id, property_id (cascade),
  chambre_id (cascade, NULL = logement entier), date_debut (première nuit
  fermée), date_fin (jour de réouverture), nb_chambres (1-500), created_at.
  RLS : l'hôte lit, ajoute, supprime ; personne d'autre. Contrôles par
  `controler_fermeture_sejour_keyli`. Index `idx_fermetures_sejour`.
- Fonctions nouvelles : `changer_disponibilite_keyli`,
  `chambres_ouvertes_keyli`. Reprises : `occupation_sejour_keyli` (+ nuits
  fermées), `devis_sejour_keyli`, `rechercher_annonces_keyli`,
  `annonces_similaires_keyli`, `recommandations_keyli`, `mes_alertes_keyli`
  (biens au catalogue seulement).
Tests : `supabase/tests/disponibilite_biens_keyli.test.sql` (41).
