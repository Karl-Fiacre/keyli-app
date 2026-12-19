-- ============================================================
-- Console : accès par niveau (docs/ROLES.md, « Accès à la console »)
-- Demande du porteur (2026-12-19) :
--   terrain      valide les vérifications des biens et comptes de SES villes
--   personnel    traite le support (partenariats compris) et les retours
--   admin        toute l'activité quotidienne, sans l'argent ni la technique
--   super_admin  tout : paiements, erreurs techniques, équipe, journal complet
--
-- - Terrain et personnel gardent leur rôle de compte (chercheur…) : leur
--   accès vient de la fiche du personnel, active et reliée au compte
--   (personnel_keyli.user_id). Le retirer prend effet aussitôt.
-- - Second facteur (aal2) obligatoire pour tous les niveaux.
-- - Les messages privés entre utilisateurs restent illisibles par l'équipe.
-- ============================================================

-- ---------- 1. Niveaux ----------
-- Niveau du compte connecté, sans contrôle du second facteur : sert à
-- l'écran qui demande ce second facteur. N'ouvre aucune donnée.
create or replace function public.mon_acces_console_keyli()
returns table (niveau text, villes text[])
language sql
stable
security definer
set search_path = ''
as $$
  select case when p.role_keyli in ('admin', 'super_admin') then p.role_keyli::text else f.categorie end,
         case when p.role_keyli in ('admin', 'super_admin') then '{}'::text[] else f.villes end
    from public.profiles_keyli p
    left join public.personnel_keyli f
      on f.user_id = p.user_id and f.statut = 'actif' and f.categorie in ('terrain', 'personnel')
   where p.user_id = (select auth.uid())
     and public.compte_actif_keyli(p.user_id)
     and (p.role_keyli in ('admin', 'super_admin') or f.id is not null);
$$;

-- Vérifie les documents : admins, et terrain (dans ses villes, voir plus bas)
create or replace function public.est_verificateur_keyli()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.est_admin_keyli()
      or (coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
          and exists (select 1 from public.mon_acces_console_keyli() a where a.niveau = 'terrain'));
$$;

-- Traite le support et les retours : admins et personnel
create or replace function public.est_support_keyli()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.est_admin_keyli()
      or (coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
          and exists (select 1 from public.mon_acces_console_keyli() a where a.niveau = 'personnel'));
$$;

-- Document ouvert au compte connecté : tous pour un admin ; pour le terrain,
-- le bien est dans ses villes ou, pour une pièce du compte (identité,
-- registre), l'annonceur y a une annonce en ligne. Sans annonce, la ville est
-- inconnue : le dossier reste aux admins.
create or replace function public.peut_verifier_document_keyli(p_document uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.est_admin_keyli()
      or (public.est_verificateur_keyli()
          and exists (
            select 1
              from public.mon_acces_console_keyli() a
              join public.documents_keyli d on d.id = p_document
              join public.properties_keyli b
                on case when d.property_id is not null then b.id = d.property_id
                        else b.owner_id = d.user_id and b.archived_at is null end
             where b.city = any (a.villes)));
$$;

revoke execute on function public.mon_acces_console_keyli() from public, anon;
revoke execute on function public.est_verificateur_keyli() from public, anon;
revoke execute on function public.est_support_keyli() from public, anon;
revoke execute on function public.peut_verifier_document_keyli(uuid) from public, anon;
grant execute on function public.mon_acces_console_keyli() to authenticated;
grant execute on function public.est_verificateur_keyli() to authenticated;
grant execute on function public.est_support_keyli() to authenticated;
grant execute on function public.peut_verifier_document_keyli(uuid) to authenticated;

-- ---------- 2. Contrôles des fonctions existantes ----------
-- Seules des lignes précises changent : la définition en place est reprise
-- et modifiée, avec échec si le texte attendu n'y est pas exactement une
-- fois. Les droits d'exécution sont conservés.
create function pg_temp.modifier(p_fonction regprocedure, p_avant text, p_apres text)
returns void
language plpgsql
as $$
declare
  v_def text := pg_get_functiondef(p_fonction);
begin
  if (length(v_def) - length(replace(v_def, p_avant, ''))) <> length(p_avant) then
    raise exception 'Texte attendu une fois dans % : %', p_fonction, p_avant;
  end if;
  execute replace(v_def, p_avant, p_apres);
end;
$$;

-- Argent et technique : super_admin seul
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.controles_paiements_keyli()',
    'public.synthese_paiements_keyli(date, date)',
    'public.paiements_admin_keyli(text, integer)',
    'public.erreurs_recentes_keyli(integer)']
  loop
    perform pg_temp.modifier(f::regprocedure, 'public.est_admin_keyli()', 'public.est_super_admin_keyli()');
    perform pg_temp.modifier(f::regprocedure, 'Action réservée aux administrateurs', 'Action réservée au super_admin');
  end loop;
end;
$$;

-- Centre de contrôle : le montant encaissé est vide pour un admin
select pg_temp.modifier('public.admin_indicateurs_keyli()'::regprocedure,
  'select coalesce(sum(amount), 0) from public.transactions_keyli',
  'select case when public.est_super_admin_keyli() then coalesce(sum(amount), 0) end from public.transactions_keyli');

drop policy "Admin lit toutes les transactions" on public.transactions_keyli;
create policy "Super admin lit toutes les transactions" on public.transactions_keyli
  for select to authenticated using ((select public.est_super_admin_keyli()));
drop policy "Admin lit toutes les tentatives de paiement" on public.payment_attempts_keyli;
create policy "Super admin lit toutes les tentatives de paiement" on public.payment_attempts_keyli
  for select to authenticated using ((select public.est_super_admin_keyli()));

-- Vérifications : admins et terrain
select pg_temp.modifier('public.admin_file_verification_keyli(public.document_status_keyli, integer)'::regprocedure,
  'if not public.est_admin_keyli() then', 'if not public.est_verificateur_keyli() then');
select pg_temp.modifier('public.admin_file_verification_keyli(public.document_status_keyli, integer)'::regprocedure,
  'where d.status = p_statut', 'where d.status = p_statut and public.peut_verifier_document_keyli(d.id)');
select pg_temp.modifier('public.admin_reviser_document_keyli(uuid, public.document_status_keyli, text)'::regprocedure,
  'if not public.est_admin_keyli() then', 'if not public.peut_verifier_document_keyli(p_document) then');
-- Personne ne valide ses propres documents (sauf le super_admin, dernier
-- recours quand il n'y a pas d'autre vérificateur)
select pg_temp.modifier('public.admin_reviser_document_keyli(uuid, public.document_status_keyli, text)'::regprocedure,
  'if v_doc.status <> ''pending'' then',
  'if v_doc.user_id = (select auth.uid()) and not public.est_super_admin_keyli() then
    raise exception ''Vos propres documents doivent être vérifiés par une autre personne'' using errcode = ''23514'';
  end if;
  if v_doc.status <> ''pending'' then');

-- Fichiers : mêmes documents que la file, jamais tout le bucket au terrain
create or replace function public.peut_ouvrir_fichier_verification_keyli(p_chemin text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.est_admin_keyli()
      or (public.est_verificateur_keyli()
          and exists (select 1 from public.documents_keyli d
                       where d.file_url = p_chemin and public.peut_verifier_document_keyli(d.id)));
$$;
revoke execute on function public.peut_ouvrir_fichier_verification_keyli(text) from public, anon;
grant execute on function public.peut_ouvrir_fichier_verification_keyli(text) to authenticated;

drop policy "Documents keyli : lecture admin" on storage.objects;
create policy "Documents keyli : lecture des vérificateurs"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'documents_keyli' and public.peut_ouvrir_fichier_verification_keyli(name));

-- ---------- 3. Support et retours : admins et personnel ----------
drop policy "Support : lecture admin" on public.demandes_support_keyli;
drop policy "Support : suivi admin" on public.demandes_support_keyli;
create policy "Support : lecture de l'équipe" on public.demandes_support_keyli
  for select to authenticated using ((select public.est_support_keyli()));
create policy "Support : suivi de l'équipe" on public.demandes_support_keyli
  for update to authenticated
  using ((select public.est_support_keyli())) with check ((select public.est_support_keyli()));

drop policy "Admin lit tous les retours" on public.feedback_keyli;
drop policy "Admin répond aux retours" on public.feedback_keyli;
create policy "L'équipe lit tous les retours" on public.feedback_keyli
  for select to authenticated using ((select public.est_support_keyli()));
create policy "L'équipe répond aux retours" on public.feedback_keyli
  for update to authenticated
  using ((select public.est_support_keyli())) with check ((select public.est_support_keyli()));

-- Auteurs des retours : le personnel ne lit pas la table des profils, il
-- voit seulement qui a écrit
create or replace function public.auteurs_retours_keyli(p_ids uuid[])
returns table (user_id uuid, nom text, email text, role public.user_role_keyli)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.est_support_keyli() then
    raise exception 'Action réservée à l''équipe' using errcode = '42501';
  end if;
  return query
    select p.user_id,
           coalesce(case when p.role_keyli = 'agency' then nullif(btrim(p.nom_agence), '') end,
                    nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''), p.email, 'Compte Keyli'),
           p.email, p.role_keyli
      from public.profiles_keyli p
     where p.user_id = any (p_ids[1:200])
       and exists (select 1 from public.feedback_keyli r where r.user_id = p.user_id);
end;
$$;
revoke execute on function public.auteurs_retours_keyli(uuid[]) from public, anon;
grant execute on function public.auteurs_retours_keyli(uuid[]) to authenticated;

-- Chaque réponse ou changement de statut laisse une trace (qui, quoi)
create or replace function public.journaliser_suivi_keyli()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    perform public.journaliser_keyli(tg_argv[0] || '_suivi', tg_argv[0], new.id::text,
      jsonb_build_object('statut', coalesce(to_jsonb(new) ->> 'statut', to_jsonb(new) ->> 'status')));
  end if;
  return null;
end;
$$;
revoke execute on function public.journaliser_suivi_keyli() from public, anon, authenticated;
create trigger trg_demandes_support_journal after update of statut, note_admin on public.demandes_support_keyli
  for each row execute function public.journaliser_suivi_keyli('support');
create trigger trg_feedback_keyli_journal after update of status, admin_response on public.feedback_keyli
  for each row execute function public.journaliser_suivi_keyli('retour');

-- ---------- 4. Donner et retirer l'accès depuis la fiche ----------
-- Noms des fonctions conservés ; elles ouvrent désormais l'accès du niveau de
-- la fiche. Le terrain et le personnel ne changent pas de rôle de compte.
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
  if v_fiche.statut <> 'actif' or v_fiche.email is null then
    raise exception 'L''accès à la console demande une fiche active avec un email' using errcode = '23514';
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

  if v_fiche.categorie = 'admin' then
    if v_role not in ('admin', 'super_admin') then
      perform public.super_admin_changer_role_keyli(v_user, 'admin');
      update public.personnel_keyli set role_avant = v_role where id = p_id;
    end if;
  elsif v_role in ('admin', 'super_admin') then
    -- Un accès limité n'enlèverait rien à un admin : ne pas le laisser croire
    raise exception 'Ce compte est déjà administrateur : utilisez une fiche « Admin »' using errcode = '23514';
  end if;
  update public.personnel_keyli set user_id = v_user, updated_at = now() where id = p_id;
  perform public.journaliser_keyli('personnel_acces_' || v_fiche.categorie, 'personnel', p_id::text,
    jsonb_build_object('user_id', v_user, 'villes', v_fiche.villes));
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
  if v_fiche.categorie = 'admin' then
    -- Refuse pour un super_admin et pour soi-même ; journalisé
    perform public.super_admin_changer_role_keyli(v_fiche.user_id, coalesce(v_fiche.role_avant, 'user'));
  end if;
  update public.personnel_keyli set user_id = null, role_avant = null, updated_at = now() where id = p_id;
  perform public.journaliser_keyli('personnel_acces_retire', 'personnel', p_id::text,
    jsonb_build_object('user_id', v_fiche.user_id, 'categorie', v_fiche.categorie));
end;
$$;

select pg_temp.modifier(
  'public.super_admin_enregistrer_personnel_keyli(uuid, text, text, text, text, text, text, text[], date, text)'::regprocedure,
  'l''''accès admin pour changer', 'l''''accès à la console pour changer');
drop function pg_temp.modifier(regprocedure, text, text);

-- ---------- 5. Journal des actions de l'équipe (super_admin) ----------
create or replace function public.journal_equipe_keyli(p_limite integer default 200)
returns table (id uuid, fait_le timestamptz, auteur text, action text, objet text, objet_id text, details jsonb)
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
    select j.id, j.created_at,
           coalesce(nullif(btrim(concat_ws(' ', f.prenom, f.nom)), ''),
                    nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''), p.email, 'Compte supprimé'),
           j.action, j.entity_type, j.entity_id, j.details
      from public.audit_logs_keyli j
      left join public.profiles_keyli p on p.user_id = j.admin_id
      left join public.personnel_keyli f on f.user_id = j.admin_id
     order by j.created_at desc, j.id
     limit least(greatest(coalesce(p_limite, 200), 1), 500);
end;
$$;
revoke execute on function public.journal_equipe_keyli(integer) from public, anon;
grant execute on function public.journal_equipe_keyli(integer) to authenticated;
