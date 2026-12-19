-- Équipe (migration 20261219120000_personnel_keyli.sql)
begin;
create extension if not exists pgtap with schema extensions;
set local role postgres;
set local search_path = "$user", public, extensions;
select plan(24);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('a1900000-0000-0000-0000-00000000005a', 'eq-sa@test.local', now(), '{}'),
  ('a1900000-0000-0000-0000-0000000000ad', 'eq-ad@test.local', now(), '{}'),
  ('a1900000-0000-0000-0000-000000000001', 'eq-p@test.local', now(), '{"role_keyli": "owner"}'),
  ('a1900000-0000-0000-0000-000000000002', 'eq-nc@test.local', null, '{}');
update public.profiles_keyli set role_keyli = 'super_admin' where user_id = 'a1900000-0000-0000-0000-00000000005a';
update public.profiles_keyli set role_keyli = 'admin' where user_id = 'a1900000-0000-0000-0000-0000000000ad';

create function pg_temp.connecter(uid text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
$$;
create function pg_temp.fiche(mail text, cat text, villes text[] default '{}') returns uuid language sql as $$
  select public.super_admin_enregistrer_personnel_keyli(null, 'Awa', 'Essai', '+225 07 00 00 00 00', mail, cat, 'Vérification', villes, null, null);
$$;

set local role authenticated;
select pg_temp.connecter('a1900000-0000-0000-0000-0000000000ad');
select throws_ok($$ select pg_temp.fiche('x@test.local', 'admin') $$, '42501', null, 'Un admin ne crée pas de fiche');
select throws_ok($$ select * from public.equipe_keyli() $$, '42501', null, 'Un admin ne lit pas l''équipe');
select pg_temp.connecter('a1900000-0000-0000-0000-00000000005a', 'aal1');
select throws_ok($$ select pg_temp.fiche('x@test.local', 'admin') $$, '42501', null, 'Second facteur obligatoire');

select pg_temp.connecter('a1900000-0000-0000-0000-00000000005a');
select is((select count(*)::int from public.equipe_keyli() where user_id = 'a1900000-0000-0000-0000-0000000000ad' and id is null),
  1, 'Un admin sans fiche apparaît dans l''équipe');
select lives_ok($$ select set_config('t.admin', pg_temp.fiche('EQ-P@test.local', 'admin')::text, true) $$, 'Fiche admin créée');
select is((select email || telephone from public.personnel_keyli where id = current_setting('t.admin')::uuid),
  'eq-p@test.local+2250700000000', 'Email et téléphone normalisés');
select throws_ok($$ select pg_temp.fiche('eq-p@test.local', 'personnel') $$, '23505', null, 'Un email, une fiche');
select throws_ok($$ select pg_temp.fiche(null, 'admin') $$, '23514', null, 'Email obligatoire pour un admin');
select throws_ok($$ select pg_temp.fiche(null, 'terrain') $$, '23514', null, 'Ville obligatoire sur le terrain');
select lives_ok($$ select set_config('t.terrain', pg_temp.fiche(null, 'terrain', '{Bouaké}')::text, true) $$, 'Fiche terrain créée');
select throws_ok($$ insert into public.personnel_keyli (prenom) values ('x') $$, '42501', null, 'Aucune écriture directe');
select throws_ok($$ select public.super_admin_donner_acces_admin_keyli(current_setting('t.terrain')::uuid) $$,
  '23514', null, 'Le terrain ne reçoit pas les droits admin');

select lives_ok($$ select public.super_admin_donner_acces_admin_keyli(current_setting('t.admin')::uuid) $$, 'Accès admin donné');
select is((select role_compte::text from public.equipe_keyli() where id = current_setting('t.admin')::uuid), 'admin', 'Rôle admin');
select is((select count(*)::int from public.equipe_keyli() where user_id = 'a1900000-0000-0000-0000-000000000001'), 1, 'Sans doublon');
select throws_ok($$ select public.super_admin_enregistrer_personnel_keyli(current_setting('t.admin')::uuid,
  'Awa', 'Essai', '+2250700000000', 'autre@test.local', 'admin', 'Vérification', '{}', null, null) $$,
  '23514', null, 'Email verrouillé tant que l''accès est ouvert');
select lives_ok($$ select public.super_admin_statut_personnel_keyli(current_setting('t.admin')::uuid, 'parti') $$, 'Départ');
select is((select role_keyli::text from public.profiles_keyli where user_id = 'a1900000-0000-0000-0000-000000000001'),
  'owner', 'Le départ retire les droits et rend l''ancien rôle');
select throws_ok($$ select public.super_admin_donner_acces_admin_keyli(current_setting('t.admin')::uuid) $$,
  '23514', null, 'Pas d''accès pour une personne partie');

select throws_ok($$ select public.super_admin_donner_acces_admin_keyli(pg_temp.fiche('personne@test.local', 'admin')) $$,
  'P0002', null, 'Aucun compte pour cet email');
select throws_ok($$ select public.super_admin_donner_acces_admin_keyli(pg_temp.fiche('eq-nc@test.local', 'admin')) $$,
  '23514', null, 'Email non confirmé refusé');
select lives_ok($$ select set_config('t.sa', pg_temp.fiche('eq-sa@test.local', 'admin')::text, true);
  select public.super_admin_donner_acces_admin_keyli(current_setting('t.sa')::uuid) $$, 'Le super_admin lie sa propre fiche');
select throws_ok($$ select public.super_admin_statut_personnel_keyli(current_setting('t.sa')::uuid, 'parti') $$,
  '42501', null, 'Un super_admin ne perd pas ses droits par erreur');
select ok((select count(*) >= 5 from public.audit_logs_keyli where entity_type = 'personnel'), 'Actions journalisées');
select * from finish();
rollback;
