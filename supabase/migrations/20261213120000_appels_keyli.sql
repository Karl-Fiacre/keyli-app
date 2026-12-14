-- ============================================================
-- Appels audio dans Keyli (demande du porteur, 2026-12-13), par Agora.
-- Détail : docs/MODULES/appels.md.
-- ------------------------------------------------------------
-- La voix passe par Agora ; Keyli ne garde que la trace de l'appel (qui,
-- quand, durée), jamais le son. Les numéros de téléphone restent privés.
--   - appels_keyli : un appel = un appelant, un appelé, une conversation
--     (bien) ; statut sonne → en_cours → termine, ou refuse / manque /
--     annule. Temps réel : l'appelé voit l'appel arriver.
--   - Mêmes règles que la messagerie : seulement entre deux personnes qui se
--     sont déjà écrit au sujet de ce bien, jamais entre comptes bloqués ou
--     suspendus. Gratuit, sans forfait (PRD 11.3 : aucun paywall).
--   - Aucune écriture directe : lancer_appel_keyli, repondre_appel_keyli,
--     terminer_appel_keyli. Le jeton Agora est délivré par la fonction Edge
--     appel-agora, qui relit l'appel avec les droits de l'utilisateur.
-- ============================================================

create table public.appels_keyli (
  id           uuid primary key default gen_random_uuid(),
  appelant_id  uuid not null references auth.users(id) on delete cascade,
  appele_id    uuid not null references auth.users(id) on delete cascade,
  property_id  uuid references public.properties_keyli(id) on delete set null,
  -- Nom du canal Agora (64 caractères au plus, lettres et chiffres)
  canal        text not null unique,
  statut       text not null default 'sonne'
                 check (statut in ('sonne', 'en_cours', 'termine', 'refuse', 'manque', 'annule')),
  created_at   timestamptz not null default now(),
  decroche_at  timestamptz,
  fin_at       timestamptz,
  constraint appels_keyli_deux_personnes check (appelant_id <> appele_id)
);

comment on table public.appels_keyli is
  'Appels audio Agora (docs/MODULES/appels.md) : trace seulement, jamais le son. Écrite par les fonctions *_appel_keyli.';

create index idx_appels_appele_date on public.appels_keyli (appele_id, created_at desc);
create index idx_appels_appelant_date on public.appels_keyli (appelant_id, created_at desc);
create index idx_appels_actifs on public.appels_keyli (statut) where statut in ('sonne', 'en_cours');

-- RLS : chacun lit ses appels ; aucune écriture directe
alter table public.appels_keyli enable row level security;

create policy "Participant lit ses appels"
  on public.appels_keyli for select
  to authenticated
  using ((select auth.uid()) in (appelant_id, appele_id));

revoke all on public.appels_keyli from anon, authenticated;
grant select on public.appels_keyli to authenticated;

-- Temps réel : l'appelé est prévenu dès l'insertion (la RLS filtre)
do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'appels_keyli') then
    alter publication supabase_realtime add table public.appels_keyli;
  end if;
end;
$$;

-- Durées : sonnerie 45 s ; un appel resté « en cours » 2 h (téléphone
-- coupé sans raccrocher) est clos
create or replace function public.expirer_appels_keyli()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.appels_keyli
     set statut = 'manque', fin_at = now()
   where statut = 'sonne' and created_at < now() - interval '45 seconds';
  update public.appels_keyli
     set statut = 'termine', fin_at = now()
   where statut = 'en_cours' and decroche_at < now() - interval '2 hours';
$$;

revoke execute on function public.expirer_appels_keyli() from public, anon, authenticated;

-- Lance un appel. Retourne l'appel créé (canal compris).
create or replace function public.lancer_appel_keyli(p_interlocuteur uuid, p_property uuid)
returns public.appels_keyli
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_moi   uuid := (select auth.uid());
  v_appel public.appels_keyli;
begin
  if v_moi is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  if p_interlocuteur is null or p_interlocuteur = v_moi then
    raise exception 'Interlocuteur invalide' using errcode = '22023';
  end if;
  if not public.compte_actif_keyli(v_moi) then
    raise exception 'Compte suspendu' using errcode = '42501';
  end if;
  if not public.compte_actif_keyli(p_interlocuteur)
     or exists (select 1 from public.profiles_keyli p
                 where p.user_id = p_interlocuteur and p.compte_supprime_le is not null) then
    raise exception 'Cet utilisateur ne peut pas être appelé' using errcode = '42501';
  end if;
  if public.bloque_entre_keyli(v_moi, p_interlocuteur) then
    raise exception 'Appel impossible : l''un de vous a bloqué l''autre' using errcode = '42501';
  end if;
  -- Comme la messagerie : seulement dans une conversation existante
  if not exists (
    select 1 from public.messages_keyli m
     where m.property_id is not distinct from p_property
       and ((m.from_user = v_moi and m.to_user = p_interlocuteur)
         or (m.from_user = p_interlocuteur and m.to_user = v_moi))
  ) then
    raise exception 'Écrivez d''abord à cette personne au sujet de l''annonce' using errcode = '42501';
  end if;
  -- Contre les appels en rafale
  if (select count(*) from public.appels_keyli a
       where a.appelant_id = v_moi and a.created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Trop d''appels en une heure, réessayez plus tard' using errcode = '23514';
  end if;

  perform public.expirer_appels_keyli();
  if exists (select 1 from public.appels_keyli a
              where a.statut in ('sonne', 'en_cours')
                and (a.appelant_id in (v_moi, p_interlocuteur) or a.appele_id in (v_moi, p_interlocuteur))) then
    raise exception 'Un appel est déjà en cours, réessayez dans un instant' using errcode = '23514';
  end if;

  v_appel.id := gen_random_uuid();
  insert into public.appels_keyli (id, appelant_id, appele_id, property_id, canal)
  values (v_appel.id, v_moi, p_interlocuteur, p_property, 'keyli' || replace(v_appel.id::text, '-', ''))
  returning * into v_appel;
  return v_appel;
end;
$$;

-- L'appelé décroche ou refuse. Statut renvoyé : en_cours si la
-- conversation commence, sinon l'état final de l'appel.
create or replace function public.repondre_appel_keyli(p_appel uuid, p_accepte boolean)
returns public.appels_keyli
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appel public.appels_keyli;
begin
  perform public.expirer_appels_keyli();
  select * into v_appel from public.appels_keyli
   where id = p_appel and appele_id = (select auth.uid())
   for update;
  if not found then
    raise exception 'Appel introuvable' using errcode = 'P0002';
  end if;
  -- Déjà fini (raccroché, ou 45 s écoulées) : renvoyé tel quel, l'écran
  -- l'annonce ; pas d'erreur, qui annulerait aussi le passage à « manqué »
  if v_appel.statut <> 'sonne' then
    return v_appel;
  end if;
  update public.appels_keyli
     set statut = case when coalesce(p_accepte, false) then 'en_cours' else 'refuse' end,
         decroche_at = case when coalesce(p_accepte, false) then now() end,
         fin_at = case when coalesce(p_accepte, false) then null else now() end
   where id = p_appel
  returning * into v_appel;
  return v_appel;
end;
$$;

-- Raccrocher (l'un ou l'autre). Appel déjà fini : rien à faire.
create or replace function public.terminer_appel_keyli(p_appel uuid)
returns public.appels_keyli
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_moi   uuid := (select auth.uid());
  v_appel public.appels_keyli;
begin
  select * into v_appel from public.appels_keyli
   where id = p_appel and v_moi in (appelant_id, appele_id)
   for update;
  if not found then
    raise exception 'Appel introuvable' using errcode = 'P0002';
  end if;
  if v_appel.statut not in ('sonne', 'en_cours') then
    return v_appel;
  end if;
  update public.appels_keyli
     set statut = case
                    when v_appel.statut = 'en_cours' then 'termine'
                    when v_moi = v_appel.appelant_id then 'annule'
                    else 'refuse'
                  end,
         fin_at = now()
   where id = p_appel
  returning * into v_appel;
  return v_appel;
end;
$$;

revoke execute on function public.lancer_appel_keyli(uuid, uuid) from public, anon;
revoke execute on function public.repondre_appel_keyli(uuid, boolean) from public, anon;
revoke execute on function public.terminer_appel_keyli(uuid) from public, anon;
grant execute on function public.lancer_appel_keyli(uuid, uuid) to authenticated;
grant execute on function public.repondre_appel_keyli(uuid, boolean) to authenticated;
grant execute on function public.terminer_appel_keyli(uuid) to authenticated;

-- Compte supprimé (supprimer_compte_keyli anonymise le profil) : sa trace
-- d'appels est effacée avec ses messages
create or replace function public.effacer_appels_compte_supprime_keyli()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.appels_keyli where new.user_id in (appelant_id, appele_id);
  return new;
end;
$$;

revoke execute on function public.effacer_appels_compte_supprime_keyli() from public, anon, authenticated;

create trigger on_compte_supprime_appels_keyli
  after update of compte_supprime_le on public.profiles_keyli
  for each row
  when (old.compte_supprime_le is null and new.compte_supprime_le is not null)
  execute function public.effacer_appels_compte_supprime_keyli();
