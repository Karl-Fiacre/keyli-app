-- ============================================================
-- Disponibilité des biens (demande du porteur, 2026-12-22)
-- docs/MODULES/disponibilite.md
--
-- 1. Tout bien : « indisponible » (loué, travaux, hôtel fermé…) le retire du
--    catalogue (recherche, carte, similaires, suggestions) jusqu'à ce que
--    l'annonceur le remette disponible. La fiche reste lisible par lien ou
--    favori, avec la mention « Indisponible ». La mise en ligne continue de
--    compter dans le forfait (sinon : rotation d'annonces sans limite).
-- 2. Bien vendu : invisible des chercheurs, fiche comprise. C'est une
--    annonce archivée (archived_at) : les règles existantes s'appliquent,
--    et une vente annulée = nouvelle mise en ligne (PRD_REGLES, archivée
--    puis republiée).
-- 3. Séjours : l'hôte ferme des nuits (chambres d'un type, ou logement
--    entier) pour les réservations prises hors de Keyli.
-- ============================================================

create type public.disponibilite_bien_keyli as enum ('disponible', 'indisponible', 'vendu');

alter table public.properties_keyli
  add column disponibilite        public.disponibilite_bien_keyli not null default 'disponible',
  add column disponibilite_depuis timestamptz,
  add constraint properties_keyli_vendu
    check (disponibilite <> 'vendu' or (archived_at is not null and status = 'a_vendre'));

-- Lecture seule pour le client (droits par colonne, 20261110120000) :
-- l'écriture passe par changer_disponibilite_keyli
grant select (disponibilite, disponibilite_depuis) on public.properties_keyli to anon, authenticated;

-- ------------------------------------------------------------
-- Changer la disponibilité d'un de ses biens
-- ------------------------------------------------------------
create function public.changer_disponibilite_keyli(
  p_property            uuid,
  p_disponibilite       public.disponibilite_bien_keyli,
  p_accepte_depassement boolean default false  -- vente annulée au-delà du forfait
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_p public.properties_keyli%rowtype;
begin
  if v_uid is null or not public.compte_actif_keyli(v_uid) then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  select * into v_p from public.properties_keyli where id = p_property for update;
  if not found or v_p.owner_id <> v_uid then
    raise exception 'Annonce introuvable' using errcode = '42501';
  end if;
  if p_disponibilite is null or v_p.disponibilite = p_disponibilite then
    return;
  end if;
  if v_p.archived_at is not null and v_p.disponibilite <> 'vendu' then
    raise exception 'Cette annonce est archivée' using errcode = '23514';
  end if;

  if p_disponibilite = 'vendu' then
    if v_p.status <> 'a_vendre' then
      raise exception 'Seul un bien à vendre peut être marqué vendu' using errcode = '23514';
    end if;
    update public.properties_keyli
       set disponibilite = 'vendu', disponibilite_depuis = now(), archived_at = now()
     where id = p_property;
  elsif v_p.disponibilite = 'vendu' then
    if p_disponibilite <> 'disponible' then
      raise exception 'Ce bien est marqué vendu : remettez-le d''abord en vente' using errcode = '23514';
    end if;
    -- Vente annulée : contrôle du forfait par controler_publication_keyli
    update public.properties_keyli
       set disponibilite = 'disponible', disponibilite_depuis = now(), archived_at = null,
           accepte_depassement = coalesce(p_accepte_depassement, false)
     where id = p_property;
  else
    update public.properties_keyli
       set disponibilite = p_disponibilite, disponibilite_depuis = now()
     where id = p_property;
  end if;
end;
$$;

revoke execute on function public.changer_disponibilite_keyli(uuid, public.disponibilite_bien_keyli, boolean)
  from public, anon;
grant execute on function public.changer_disponibilite_keyli(uuid, public.disponibilite_bien_keyli, boolean)
  to authenticated;

-- ------------------------------------------------------------
-- Hôtel dont tous les types de chambres sont désactivés : hors catalogue.
-- Un hôtel qui n'a pas encore décrit ses chambres reste affiché.
-- SECURITY DEFINER : le public ne lit pas les chambres désactivées.
-- ------------------------------------------------------------
create function public.chambres_ouvertes_keyli(p_property uuid, p_type public.property_type_keyli)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not public.est_hotelier_keyli(p_type)
      or exists (select 1 from public.types_chambres_keyli t where t.property_id = p_property and t.actif)
      or not exists (select 1 from public.types_chambres_keyli t where t.property_id = p_property)
$$;

revoke execute on function public.chambres_ouvertes_keyli(uuid, public.property_type_keyli) from public;
grant execute on function public.chambres_ouvertes_keyli(uuid, public.property_type_keyli) to anon, authenticated;

-- ------------------------------------------------------------
-- Nuits fermées par l'hôte
-- ------------------------------------------------------------
create table public.fermetures_sejour_keyli (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties_keyli(id) on delete cascade,
  chambre_id   uuid references public.types_chambres_keyli(id) on delete cascade,
  date_debut   date not null,              -- première nuit fermée
  date_fin     date not null,              -- jour de réouverture (nuit non fermée)
  nb_chambres  integer not null default 1 check (nb_chambres between 1 and 500),
  created_at   timestamptz not null default now(),
  constraint fermetures_sejour_dates check (date_fin > date_debut and date_fin - date_debut <= 366)
);

create index idx_fermetures_sejour
  on public.fermetures_sejour_keyli (property_id, chambre_id, date_debut, date_fin);

create function public.controler_fermeture_sejour_keyli()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_p public.properties_keyli%rowtype;
  v_quantite integer;
begin
  -- Même verrou que l'acceptation d'une réservation (repondre_reservation_keyli)
  select * into v_p from public.properties_keyli where id = new.property_id for update;
  if not found or not v_p.sejour_court then
    raise exception 'Seul un séjour court a des dates à fermer' using errcode = '23514';
  end if;
  if public.est_hotelier_keyli(v_p.type) then
    select quantite into v_quantite from public.types_chambres_keyli
     where id = new.chambre_id and property_id = new.property_id;
    if v_quantite is null then
      raise exception 'Choisissez un type de chambre' using errcode = '23514';
    end if;
    if new.nb_chambres > v_quantite then
      raise exception 'Entre 1 et % chambre(s) de ce type', v_quantite using errcode = '23514';
    end if;
  elsif new.chambre_id is not null or new.nb_chambres <> 1 then
    raise exception 'Ce logement se ferme en entier' using errcode = '23514';
  end if;
  if new.date_fin <= (now() at time zone 'Africa/Abidjan')::date then
    raise exception 'Ces dates sont déjà passées' using errcode = '23514';
  end if;
  if (select count(*) from public.fermetures_sejour_keyli
       where property_id = new.property_id and date_fin > current_date) >= 300 then
    raise exception 'Trop de périodes fermées pour cette annonce' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function public.controler_fermeture_sejour_keyli() from public, anon, authenticated;

create trigger trg_fermetures_sejour_controle
  before insert on public.fermetures_sejour_keyli
  for each row execute function public.controler_fermeture_sejour_keyli();

alter table public.fermetures_sejour_keyli enable row level security;

-- Le public ne lit jamais cette table : il voit seulement des nuits complètes
create policy "Hôte lit les fermetures de ses annonces"
  on public.fermetures_sejour_keyli for select to authenticated
  using (exists (select 1 from public.properties_keyli p
                  where p.id = property_id and p.owner_id = (select auth.uid())));

create policy "Hôte ferme des nuits de ses annonces"
  on public.fermetures_sejour_keyli for insert to authenticated
  with check (public.compte_actif_keyli((select auth.uid()))
    and exists (select 1 from public.properties_keyli p
                 where p.id = property_id and p.owner_id = (select auth.uid())));

create policy "Hôte rouvre des nuits de ses annonces"
  on public.fermetures_sejour_keyli for delete to authenticated
  using (exists (select 1 from public.properties_keyli p
                  where p.id = property_id and p.owner_id = (select auth.uid())));

revoke all on public.fermetures_sejour_keyli from anon, authenticated;
grant select, delete on public.fermetures_sejour_keyli to authenticated;
grant insert (property_id, chambre_id, date_debut, date_fin, nb_chambres)
  on public.fermetures_sejour_keyli to authenticated;

-- ------------------------------------------------------------
-- Occupation : réservations acceptées + nuits fermées (reprend 20261106120000)
-- ------------------------------------------------------------
create or replace function public.occupation_sejour_keyli(
  p_property uuid, p_chambre uuid, p_de date, p_a date
)
returns table (jour date, occupees integer, capacite integer)
language sql
stable
security definer
set search_path = ''
as $$
  with cap as (
    select case when p_chambre is null then 1
                else (select t.quantite from public.types_chambres_keyli t
                       where t.id = p_chambre and t.property_id = p_property) end as n
  )
  select g.jour::date,
         coalesce((select sum(r.nb_chambres) from public.reservations_keyli r
                    where r.property_id = p_property
                      and r.chambre_id is not distinct from p_chambre
                      and r.statut = 'acceptee'
                      and r.date_arrivee <= g.jour::date and r.date_depart > g.jour::date), 0)::integer
         -- Chambres (ou logement) fermées par l'hôte ces nuits-là
         + coalesce((select sum(f.nb_chambres) from public.fermetures_sejour_keyli f
                      where f.property_id = p_property
                        and f.chambre_id is not distinct from p_chambre
                        and f.date_debut <= g.jour::date and f.date_fin > g.jour::date), 0)::integer,
         (select n from cap)::integer
    from generate_series(p_de, p_a - 1, interval '1 day') as g(jour)
   where p_de is not null and p_a is not null and p_a > p_de and p_a - p_de <= 400
     and exists (select 1 from public.properties_keyli p
                  where p.id = p_property and p.archived_at is null and p.sejour_court)
$$;

-- ------------------------------------------------------------
-- Devis : refus si le bien est indisponible (reprend 20261106120000)
-- ------------------------------------------------------------
create or replace function public.devis_sejour_keyli(
  p_property  uuid,
  p_chambre   uuid,
  p_arrivee   date,
  p_depart    date,
  p_voyageurs integer,
  p_chambres  integer default 1
)
returns table (nuits integer, prix_nuit numeric, montant_total numeric, restantes integer, motif text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_p public.properties_keyli%rowtype;
  v_c public.types_chambres_keyli%rowtype;
  v_aujourdhui date := (now() at time zone 'Africa/Abidjan')::date;
  v_nuits integer;
  v_prix numeric;
  v_capacite_voyageurs integer;
  v_restantes integer;
  v_chambres integer := coalesce(p_chambres, 1);
begin
  select * into v_p from public.properties_keyli where id = p_property and archived_at is null;
  if not found or not v_p.sejour_court then
    return query select null::integer, null::numeric, null::numeric, null::integer,
                        'Cette annonce ne se réserve pas à la nuit'::text;
    return;
  end if;

  if v_p.disponibilite <> 'disponible' then
    return query select null::integer, null::numeric, null::numeric, null::integer,
                        'Indisponible pour le moment'::text;
    return;
  end if;

  if public.est_hotelier_keyli(v_p.type) then
    select * into v_c from public.types_chambres_keyli
     where id = p_chambre and property_id = p_property and actif;
    if not found then
      return query select null::integer, null::numeric, null::numeric, null::integer,
                          'Choisissez un type de chambre'::text;
      return;
    end if;
    v_prix := v_c.prix_nuit;
    if v_chambres < 1 or v_chambres > v_c.quantite then
      return query select null::integer, null::numeric, null::numeric, null::integer,
                          format('Entre 1 et %s chambre(s) de ce type', v_c.quantite);
      return;
    end if;
    v_capacite_voyageurs := v_c.voyageurs_max * v_chambres;
  else
    if p_chambre is not null or v_chambres <> 1 then
      return query select null::integer, null::numeric, null::numeric, null::integer,
                          'Ce logement se réserve en entier'::text;
      return;
    end if;
    v_prix := v_p.price;
    v_capacite_voyageurs := coalesce(v_p.voyageurs_max, 50);
  end if;

  if p_arrivee is null or p_depart is null then
    return query select null::integer, v_prix, null::numeric, null::integer, 'Choisissez vos dates'::text;
    return;
  end if;
  v_nuits := p_depart - p_arrivee;
  if p_arrivee < v_aujourdhui then
    return query select null::integer, v_prix, null::numeric, null::integer,
                        'La date d''arrivée est déjà passée'::text;
    return;
  end if;
  if v_nuits < 1 then
    return query select null::integer, v_prix, null::numeric, null::integer,
                        'Le départ doit suivre l''arrivée'::text;
    return;
  end if;
  if p_arrivee > v_aujourdhui + 365 then
    return query select v_nuits, v_prix, null::numeric, null::integer,
                        'Réservation possible jusqu''à un an à l''avance'::text;
    return;
  end if;
  if v_nuits > 90 then
    return query select v_nuits, v_prix, null::numeric, null::integer,
                        '90 nuits au plus : au-delà, écrivez à l''annonceur'::text;
    return;
  end if;
  if v_nuits < v_p.nuits_min then
    return query select v_nuits, v_prix, null::numeric, null::integer,
                        format('Séjour de %s nuit(s) minimum', v_p.nuits_min);
    return;
  end if;
  if coalesce(p_voyageurs, 0) < 1 or p_voyageurs > v_capacite_voyageurs then
    return query select v_nuits, v_prix, null::numeric, null::integer,
                        format('%s voyageur(s) au plus', v_capacite_voyageurs);
    return;
  end if;

  select min(o.capacite - o.occupees) into v_restantes
    from public.occupation_sejour_keyli(p_property, p_chambre, p_arrivee, p_depart) o;
  if coalesce(v_restantes, 0) < v_chambres then
    return query select v_nuits, v_prix, v_prix * v_nuits * v_chambres, greatest(coalesce(v_restantes, 0), 0),
                        'Ces dates ne sont plus disponibles'::text;
    return;
  end if;

  return query select v_nuits, v_prix, v_prix * v_nuits * v_chambres, v_restantes, null::text;
end;
$$;

-- ------------------------------------------------------------
-- Recherche (reprend 20261123120000) : biens au catalogue seulement
-- ------------------------------------------------------------
create or replace function public.rechercher_annonces_keyli(
  p_statut      public.property_status_keyli default null,
  p_type        public.property_type_keyli default null,
  p_commune     uuid default null,
  p_quartier    uuid default null,
  p_prix_min    numeric default null,
  p_prix_max    numeric default null,
  p_pieces_min  integer default null,
  p_meuble      boolean default null,
  p_avantages   uuid[] default '{}',      -- l'annonce doit les avoir TOUS
  p_tri         text default 'pertinence', -- pertinence | recent | prix_croissant | prix_decroissant
  p_limite      integer default 20,
  p_decalage    integer default 0,
  p_sejour      boolean default null,     -- true : séjours courts seulement
  p_arrivee     date default null,        -- avec p_depart : libres sur toutes ces nuits
  p_depart      date default null,
  p_voyageurs   integer default null,
  p_lat         double precision default null, -- avec p_lng et p_rayon_km : recherche par rayon
  p_lng         double precision default null,
  p_rayon_km    numeric default null,
  p_types       public.property_type_keyli[] default null -- au moins un de ces types (vide ou null : tous)
)
returns table (
  id              uuid,
  titre           text,
  type            public.property_type_keyli,
  statut          public.property_status_keyli,
  prix            numeric,
  ville           text,
  quartier        text,
  commune         text,
  pieces          integer,
  salles_de_bain  integer,
  surface         numeric,
  meuble          boolean,
  image           text,
  verifiee        boolean,
  publiee_le      timestamptz,
  sejour_court    boolean,
  nuits_min       integer,
  distance_km     numeric,                 -- arrondie ; null sans recherche par rayon
  total           bigint                   -- nombre total de résultats (pagination)
)
language sql
stable
security invoker
set search_path = ''
as $$
  with autour as (
    select a.id, a.distance_km
      from public.annonces_autour_keyli(p_lat, p_lng, p_rayon_km) a
     where p_rayon_km is not null
  )
  select p.id, p.title, p.type, p.status, p.price, p.city, q.nom, c.nom,
         p.rooms, p.bathrooms, p.area_m2, coalesce(p.furnished, false), p.main_image_url,
         coalesce(p.is_verified, false), p.created_at, p.sejour_court, p.nuits_min,
         z.distance_km,
         count(*) over ()
    from public.properties_keyli p
    left join public.quartiers_keyli q on q.id = p.quartier_id
    left join public.communes_keyli c on c.id = q.commune_id
    left join autour z on z.id = p.id
   where p.archived_at is null
     -- Au catalogue seulement : ni indisponible, ni hôtel dont tout est fermé
     and p.disponibilite = 'disponible' and public.chambres_ouvertes_keyli(p.id, p.type)
     -- Rayon : seules les annonces du cercle ; il remplace commune et quartier
     and (p_rayon_km is null or z.id is not null)
     and (p_statut is null or p.status = p_statut)
     and (p_type is null or p.type = p_type)
     and (coalesce(cardinality(p_types), 0) = 0 or p.type = any (p_types))
     and (p_rayon_km is not null or p_quartier is null or p.quartier_id = p_quartier)
     and (p_rayon_km is not null or p_commune is null or q.commune_id = p_commune)
     and (p_prix_min is null or p.price >= p_prix_min)
     and (p_prix_max is null or p.price <= p_prix_max)
     and (p_pieces_min is null or p.rooms >= p_pieces_min)
     and (p_meuble is null or coalesce(p.furnished, false) = p_meuble)
     and (coalesce(cardinality(p_avantages), 0) = 0 or (
            select count(distinct pa.avantage_id)
              from public.property_avantages_keyli pa
             where pa.property_id = p.id and pa.avantage_id = any (p_avantages)
          ) = (select count(distinct a) from unnest(p_avantages) a))
     and (p_sejour is null or p.sejour_court = p_sejour)
     -- Dates : séjour court, durée minimum respectée, au moins une unité libre
     -- chaque nuit et assez de place pour les voyageurs
     and (p_arrivee is null or p_depart is null or (
            p.sejour_court and p_depart > p_arrivee and p_depart - p_arrivee >= p.nuits_min
            and (
              (not public.est_hotelier_keyli(p.type)
                and (p_voyageurs is null or p.voyageurs_max is null or p.voyageurs_max >= p_voyageurs)
                and not exists (select 1 from public.occupation_sejour_keyli(p.id, null, p_arrivee, p_depart) o
                                 where o.occupees >= o.capacite))
              or
              (public.est_hotelier_keyli(p.type) and exists (
                 select 1 from public.types_chambres_keyli t
                  where t.property_id = p.id and t.actif
                    and (p_voyageurs is null or t.voyageurs_max >= p_voyageurs)
                    and (select min(o.capacite - o.occupees)
                           from public.occupation_sejour_keyli(p.id, t.id, p_arrivee, p_depart) o) >= 1))
            )))
   order by
     case when p_tri = 'pertinence' then coalesce(p.is_verified, false) end desc,
     case when p_tri = 'prix_croissant' then p.price end asc,
     case when p_tri = 'prix_decroissant' then p.price end desc,
     -- Recherche par rayon : à tri égal, les plus proches d'abord
     case when p_tri in ('pertinence', 'prix_croissant', 'prix_decroissant') then z.distance_km end asc nulls last,
     p.created_at desc,
     p.id
   limit least(greatest(coalesce(p_limite, 20), 1), 50)
  offset greatest(coalesce(p_decalage, 0), 0);
$$;

-- ------------------------------------------------------------
-- Annonces similaires (reprend 20261115120000)
-- ------------------------------------------------------------
create or replace function public.annonces_similaires_keyli(p_id uuid, p_limite integer default 4)
returns table (
  id            uuid,
  titre         text,
  type          public.property_type_keyli,
  statut        public.property_status_keyli,
  prix          numeric,
  ville         text,
  quartier      text,
  commune       text,
  pieces        integer,
  image         text,
  verifiee      boolean,
  sejour_court  boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with ref as (
    select p.id, p.type, p.status, p.sejour_court, p.price, p.quartier_id, q.commune_id
      from public.properties_keyli p
      left join public.quartiers_keyli q on q.id = p.quartier_id
     where p.id = p_id and p.archived_at is null
  )
  select p.id, p.title, p.type, p.status, p.price, p.city, q.nom, c.nom, p.rooms, p.main_image_url,
         coalesce(p.is_verified, false), p.sejour_court
    from ref r
    join public.properties_keyli p
      on p.id <> r.id and p.archived_at is null
     and p.disponibilite = 'disponible' and public.chambres_ouvertes_keyli(p.id, p.type)
     and p.status = r.status and p.sejour_court = r.sejour_court
    left join public.quartiers_keyli q on q.id = p.quartier_id
    left join public.communes_keyli c on c.id = q.commune_id
   where p.type = r.type or (r.commune_id is not null and q.commune_id = r.commune_id)
   order by (p.quartier_id is not distinct from r.quartier_id and r.quartier_id is not null) desc,
            (q.commune_id is not distinct from r.commune_id and r.commune_id is not null) desc,
            (p.type = r.type) desc,
            abs(p.price - r.price) / greatest(r.price, 1),
            p.created_at desc
   limit least(greatest(coalesce(p_limite, 4), 1), 8);
$$;

-- ------------------------------------------------------------
-- Suggestions « Pour vous » (reprend 20261110120000)
-- ------------------------------------------------------------
create or replace function public.recommandations_keyli(p_limite integer default 10)
returns table (
  id          uuid,
  titre       text,
  type        public.property_type_keyli,
  statut      public.property_status_keyli,
  prix        numeric,
  ville       text,
  quartier    text,
  commune     text,
  image       text,
  verifiee    boolean,
  pertinence  integer
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_pref     jsonb := public.preferences_chercheur_keyli();
  v_max_q    numeric;
  v_max_t    numeric;
  v_limite   integer := least(greatest(coalesce(p_limite, 10), 1), 30);
  v_signaux  boolean;
begin
  select max(value::numeric) into v_max_q from jsonb_each_text(v_pref -> 'quartiers');
  select max(value::numeric) into v_max_t from jsonb_each_text(v_pref -> 'types');
  v_signaux := v_max_q is not null or v_max_t is not null or (v_pref -> 'prix') <> '{}'::jsonb;

  return query
  with candidats as (
    -- Colonnes nommées : la position exacte (geolocation) n'est plus lisible
    select p.id, p.title, p.type, p.status, p.price, p.city, p.quartier_id, p.main_image_url,
           p.is_verified, p.created_at, q.nom as nom_quartier, c.nom as nom_commune,
           (v_pref -> 'prix' ->> p.status::text)::numeric as mediane
      from public.properties_keyli p
      left join public.quartiers_keyli q on q.id = p.quartier_id
      left join public.communes_keyli c on c.id = q.commune_id
     where p.archived_at is null
       and p.disponibilite = 'disponible' and public.chambres_ouvertes_keyli(p.id, p.type)
       and p.owner_id <> auth.uid()
       and not exists (select 1 from public.favorites_keyli f
                        where f.user_id = auth.uid() and f.property_id = p.id)
  ),
  notes as (
    select k.*,
      case when not v_signaux then null else round(
          40 * coalesce((v_pref -> 'quartiers' ->> k.quartier_id::text)::numeric / nullif(v_max_q, 0), 0)
        + 25 * coalesce((v_pref -> 'types' ->> k.type::text)::numeric / nullif(v_max_t, 0), 0)
        + 20 * case
                 when k.mediane is null or k.mediane <= 0 then 0
                 when abs(k.price - k.mediane) / k.mediane <= 0.25 then 1
                 when abs(k.price - k.mediane) / k.mediane >= 0.60 then 0
                 else 1 - (abs(k.price - k.mediane) / k.mediane - 0.25) / 0.35
               end
        + 15 * (case when coalesce(k.is_verified, false) then 1 else 0 end)
      )::integer end as score
      from candidats k
  )
  select n.id, n.title, n.type, n.status, n.price, n.city, n.nom_quartier, n.nom_commune,
         n.main_image_url, coalesce(n.is_verified, false), n.score
    from notes n
   -- Avec des signaux, on écarte ce qui ne ressemble à rien de recherché
   where n.score is null or n.score >= 30
   order by n.score desc nulls last, coalesce(n.is_verified, false) desc, n.created_at desc
   limit v_limite;
end;
$$;

-- ------------------------------------------------------------
-- Mes alertes (reprend 20261103120000 et 20261110120000)
-- ------------------------------------------------------------
create or replace function public.mes_alertes_keyli()
returns table (
  id          uuid,
  criteres    jsonb,
  actif       boolean,
  quartier    text,
  commune     text,
  nouvelles   integer,
  created_at  timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.criteres, coalesce(a.actif, false),
         q.nom, coalesce(cq.nom, c.nom),
         (select count(*)::integer from public.properties_keyli p
           where p.archived_at is null
             and p.disponibilite = 'disponible' and public.chambres_ouvertes_keyli(p.id, p.type)
             and p.owner_id <> auth.uid()
             and p.created_at > now() - interval '7 days'
             and public.annonce_correspond_alerte_keyli(p, a.criteres)),
         a.created_at
    from public.search_alerts_keyli a
    left join public.quartiers_keyli q on q.id = (a.criteres ->> 'quartier_id')::uuid
    left join public.communes_keyli cq on cq.id = q.commune_id
    left join public.communes_keyli c on c.id = (a.criteres ->> 'commune_id')::uuid
   where a.user_id = auth.uid()
   order by a.actif desc, a.created_at desc;
$$;
