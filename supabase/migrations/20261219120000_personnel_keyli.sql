-- ============================================================
-- Équipe Keyli : fiches du personnel (docs/MODULES/admin.md, « Équipe »)
-- Demande du porteur (2026-12-19) : le super_admin crée les fiches du
-- personnel, des admins et de l'équipe de terrain depuis la console.
--
-- - Une fiche n'ouvre aucun droit. Seul l'accès admin, donné depuis la
--   fiche, change le rôle du compte (super_admin_changer_role_keyli, déjà
--   journalisée). L'équipe de terrain n'a pas de droit dans la console.
-- - Données personnelles : lecture et écriture réservées au super_admin
--   (double authentification comprise), chaque action journalisée.
-- ============================================================

create table public.personnel_keyli (
  id          uuid primary key default gen_random_uuid(),
  -- Compte Keyli lié quand un accès admin a été donné
  user_id     uuid unique references auth.users (id) on delete set null,
  prenom      text not null check (char_length(btrim(prenom)) between 1 and 80),
  nom         text not null check (char_length(btrim(nom)) between 1 and 80),
  telephone   text not null check (telephone ~ '^\+[0-9]{8,15}$'),
  email       text check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and email = lower(email) and char_length(email) <= 254),
  categorie   text not null check (categorie in ('personnel', 'admin', 'terrain')),
  fonction    text not null check (char_length(btrim(fonction)) between 2 and 120),
  -- Villes d'intervention (équipe de terrain : au moins une)
  villes      text[] not null default '{}' check (cardinality(villes) <= 20),
  statut      text not null default 'actif' check (statut in ('actif', 'pause', 'parti')),
  date_entree date,
  note        text check (char_length(note) <= 2000),
  -- Rôle du compte avant l'accès admin, rendu au retrait
  role_avant  public.user_role_keyli,
  cree_par    uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint personnel_terrain_ville check (categorie <> 'terrain' or cardinality(villes) > 0),
  constraint personnel_admin_email check (categorie <> 'admin' or email is not null)
);
create unique index idx_personnel_email on public.personnel_keyli (email) where email is not null;
create index idx_personnel_categorie on public.personnel_keyli (categorie, statut, nom);

alter table public.personnel_keyli enable row level security;
create policy "Super admin lit le personnel" on public.personnel_keyli
  for select to authenticated using ((select public.est_super_admin_keyli()));
revoke all on public.personnel_keyli from anon, authenticated;
grant select on public.personnel_keyli to authenticated;

-- ---------- Liste : fiches + admins sans fiche ----------
create or replace function public.equipe_keyli()
returns table (
  id uuid, user_id uuid, prenom text, nom text, telephone text, email text,
  categorie text, fonction text, villes text[], statut text, date_entree date,
  note text, role_compte public.user_role_keyli, double_auth boolean,
  derniere_connexion timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.est_super_admin_keyli() then
    raise exception 'Action réservée au super_admin' using errcode = '42501';
  end if;
  return query
    select f.id, coalesce(f.user_id, p.user_id), coalesce(f.prenom, p.first_name, ''), coalesce(f.nom, p.last_name, ''),
           coalesce(f.telephone, p.phone), coalesce(f.email, u.email::text),
           coalesce(f.categorie, 'admin'), f.fonction, coalesce(f.villes, '{}'::text[]),
           coalesce(f.statut, 'actif'), f.date_entree, f.note, p.role_keyli,
           exists (select 1 from auth.mfa_factors m where m.user_id = p.user_id and m.status::text = 'verified'),
           u.last_sign_in_at
      from public.personnel_keyli f
      full join (select * from public.profiles_keyli x
                  where x.role_keyli in ('admin', 'super_admin')
                     or x.user_id in (select k.user_id from public.personnel_keyli k)) p on p.user_id = f.user_id
      left join auth.users u on u.id = p.user_id
     order by 10, 4, 3;
end;
$$;

-- ---------- Créer ou modifier une fiche ----------
create or replace function public.super_admin_enregistrer_personnel_keyli(
  p_id uuid, p_prenom text, p_nom text, p_telephone text, p_email text,
  p_categorie text, p_fonction text, p_villes text[], p_date_entree date, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid := p_id;
  v_email text := nullif(lower(btrim(p_email)), '');
  v_avant public.personnel_keyli%rowtype;
begin
  if not public.est_super_admin_keyli() then
    raise exception 'Action réservée au super_admin' using errcode = '42501';
  end if;

  if p_id is null then
    insert into public.personnel_keyli
      (prenom, nom, telephone, email, categorie, fonction, villes, date_entree, note, cree_par)
    values (btrim(p_prenom), btrim(p_nom), regexp_replace(p_telephone, '[\s.-]', '', 'g'), v_email, p_categorie,
            btrim(p_fonction), coalesce(p_villes, '{}'), p_date_entree, nullif(btrim(p_note), ''), (select auth.uid()))
    returning id into v_id;
  else
    select * into v_avant from public.personnel_keyli where id = p_id for update;
    if not found then
      raise exception 'Fiche introuvable' using errcode = 'P0002';
    end if;
    -- L'accès admin est attaché à cette adresse et à cette catégorie
    if v_avant.user_id is not null
       and (v_email is distinct from v_avant.email or p_categorie <> v_avant.categorie) then
      raise exception 'Retirez d''abord l''accès admin pour changer l''email ou la catégorie' using errcode = '23514';
    end if;
    update public.personnel_keyli
       set prenom = btrim(p_prenom), nom = btrim(p_nom),
           telephone = regexp_replace(p_telephone, '[\s.-]', '', 'g'), email = v_email,
           categorie = p_categorie, fonction = btrim(p_fonction), villes = coalesce(p_villes, '{}'),
           date_entree = p_date_entree, note = nullif(btrim(p_note), ''), updated_at = now()
     where id = p_id;
  end if;

  -- Le journal ne recopie pas les coordonnées personnelles
  perform public.journaliser_keyli(
    case when p_id is null then 'personnel_cree' else 'personnel_modifie' end,
    'personnel', v_id::text, jsonb_build_object('categorie', p_categorie, 'fonction', btrim(p_fonction)));
  return v_id;
exception when unique_violation then
  raise exception 'Une fiche existe déjà avec cet email' using errcode = '23505';
end;
$$;

-- ---------- Accès admin ----------
-- La personne ouvre d'abord elle-même son compte Keyli (son mot de passe
-- n'est jamais connu de l'équipe). Aucun compte pour cet email : P0002.
create or replace function public.super_admin_donner_acces_admin_keyli(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fiche public.personnel_keyli%rowtype;
  v_user  uuid;
  v_role  public.user_role_keyli;
begin
  if not public.est_super_admin_keyli() then
    raise exception 'Action réservée au super_admin' using errcode = '42501';
  end if;
  select * into v_fiche from public.personnel_keyli where id = p_id for update;
  if not found then
    raise exception 'Fiche introuvable' using errcode = '22023';
  end if;
  if v_fiche.categorie <> 'admin' or v_fiche.statut <> 'actif' then
    raise exception 'L''accès admin demande une fiche active de catégorie « Admin »' using errcode = '23514';
  end if;

  -- Adresse confirmée obligatoire : personne ne reçoit les droits en
  -- s'inscrivant avec l'email d'un autre
  select u.id, p.role_keyli into v_user, v_role
    from auth.users u join public.profiles_keyli p on p.user_id = u.id
   where lower(u.email) = v_fiche.email;
  if v_user is null then
    raise exception 'Aucun compte Keyli n''existe avec cet email' using errcode = 'P0002';
  end if;
  if not exists (select 1 from auth.users u where u.id = v_user and u.email_confirmed_at is not null) then
    raise exception 'Ce compte n''a pas encore confirmé son adresse email' using errcode = '23514';
  end if;
  if not public.compte_actif_keyli(v_user) then
    raise exception 'Ce compte est suspendu' using errcode = '23514';
  end if;

  if v_role not in ('admin', 'super_admin') then
    perform public.super_admin_changer_role_keyli(v_user, 'admin');
    update public.personnel_keyli set role_avant = v_role where id = p_id;
  end if;
  update public.personnel_keyli set user_id = v_user, updated_at = now() where id = p_id;
  perform public.journaliser_keyli('personnel_acces_admin', 'personnel', p_id::text,
    jsonb_build_object('user_id', v_user));
end;
$$;

create or replace function public.super_admin_retirer_acces_admin_keyli(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fiche public.personnel_keyli%rowtype;
begin
  if not public.est_super_admin_keyli() then
    raise exception 'Action réservée au super_admin' using errcode = '42501';
  end if;
  select * into v_fiche from public.personnel_keyli where id = p_id for update;
  if not found then
    raise exception 'Fiche introuvable' using errcode = 'P0002';
  end if;
  if v_fiche.user_id is null then
    return;
  end if;
  -- Refuse pour un super_admin et pour soi-même ; journalisé
  perform public.super_admin_changer_role_keyli(v_fiche.user_id, coalesce(v_fiche.role_avant, 'user'));
  update public.personnel_keyli set user_id = null, role_avant = null, updated_at = now() where id = p_id;
end;
$$;

-- ---------- Statut : un départ ou une pause retire l'accès admin ----------
create or replace function public.super_admin_statut_personnel_keyli(p_id uuid, p_statut text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.est_super_admin_keyli() then
    raise exception 'Action réservée au super_admin' using errcode = '42501';
  end if;
  if p_statut <> 'actif' then
    perform public.super_admin_retirer_acces_admin_keyli(p_id);
  end if;
  update public.personnel_keyli set statut = p_statut, updated_at = now() where id = p_id;
  if not found then
    raise exception 'Fiche introuvable' using errcode = 'P0002';
  end if;
  perform public.journaliser_keyli('personnel_' || p_statut, 'personnel', p_id::text);
end;
$$;

revoke execute on function public.equipe_keyli() from public, anon;
revoke execute on function public.super_admin_enregistrer_personnel_keyli(uuid, text, text, text, text, text, text, text[], date, text) from public, anon;
revoke execute on function public.super_admin_donner_acces_admin_keyli(uuid) from public, anon;
revoke execute on function public.super_admin_retirer_acces_admin_keyli(uuid) from public, anon;
revoke execute on function public.super_admin_statut_personnel_keyli(uuid, text) from public, anon;
grant execute on function public.equipe_keyli() to authenticated;
grant execute on function public.super_admin_enregistrer_personnel_keyli(uuid, text, text, text, text, text, text, text[], date, text) to authenticated;
grant execute on function public.super_admin_donner_acces_admin_keyli(uuid) to authenticated;
grant execute on function public.super_admin_retirer_acces_admin_keyli(uuid) to authenticated;
grant execute on function public.super_admin_statut_personnel_keyli(uuid, text) to authenticated;
