-- Appels audio (migration 20261213120000_appels_keyli.sql)
begin;
create extension if not exists pgtap with schema extensions;

set local role postgres;
set local search_path = "$user", public, extensions;

select plan(18);

-- A propriétaire du bien, B a écrit à A, C n'a jamais écrit
insert into auth.users (id, email, raw_user_meta_data) values
  ('a1300000-0000-0000-0000-00000000000a', 'a-appel@test.local', '{"role_keyli": "owner"}'),
  ('a1300000-0000-0000-0000-00000000000b', 'b-appel@test.local', '{"role_keyli": "user"}'),
  ('a1300000-0000-0000-0000-00000000000c', 'c-appel@test.local', '{"role_keyli": "user"}');
insert into public.properties_keyli (id, owner_id, title, type, status, price, city, geolocation)
values ('a1300000-0000-0000-0000-0000000000b1', 'a1300000-0000-0000-0000-00000000000a', 'Villa test appel',
        'studio', 'a_louer', 100000, 'Abidjan', 'SRID=4326;POINT(-3.99 5.30)');
insert into public.messages_keyli (from_user, to_user, property_id, body) values
  ('a1300000-0000-0000-0000-00000000000b', 'a1300000-0000-0000-0000-00000000000a',
   'a1300000-0000-0000-0000-0000000000b1', 'Bonjour, le bien est-il libre ?');

create temp table appel (id uuid) on commit drop;
grant all on appel to authenticated;

-- ---------- Lancer ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a1300000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);
select throws_like(
  $$ select public.lancer_appel_keyli('a1300000-0000-0000-0000-00000000000a', 'a1300000-0000-0000-0000-0000000000b1') $$,
  '%Écrivez d''abord%', 'Pas d''appel sans conversation');

select set_config('request.jwt.claims', '{"sub": "a1300000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
select throws_like(
  $$ select public.lancer_appel_keyli('a1300000-0000-0000-0000-00000000000b', null) $$,
  '%Interlocuteur invalide%', 'Pas d''appel vers soi-même');
select throws_like(
  $$ select public.lancer_appel_keyli('a1300000-0000-0000-0000-00000000000a', null) $$,
  '%Écrivez d''abord%', 'La conversation doit porter sur le même bien');

insert into appel select (public.lancer_appel_keyli('a1300000-0000-0000-0000-00000000000a',
                                                    'a1300000-0000-0000-0000-0000000000b1')).id;
select is((select statut from public.appels_keyli where id = (select id from appel)), 'sonne',
  'L''appel sonne');
select matches((select canal from public.appels_keyli where id = (select id from appel)), '^keyli[0-9a-f]{32}$',
  'Canal Agora valide');
select throws_like(
  $$ select public.lancer_appel_keyli('a1300000-0000-0000-0000-00000000000a', 'a1300000-0000-0000-0000-0000000000b1') $$,
  '%déjà en cours%', 'Un seul appel à la fois');
select throws_ok(
  $$ insert into public.appels_keyli (appelant_id, appele_id, canal)
     values ('a1300000-0000-0000-0000-00000000000b', 'a1300000-0000-0000-0000-00000000000a', 'x') $$,
  '42501', null, 'Aucune écriture directe');

-- ---------- Visibilité ----------
select set_config('request.jwt.claims', '{"sub": "a1300000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);
select is((select count(*)::int from public.appels_keyli), 0, 'Un tiers ne voit pas l''appel');
select throws_like(
  $$ select public.repondre_appel_keyli((select id from appel), true) $$,
  '%introuvable%', 'Un tiers ne peut pas décrocher');

-- ---------- Répondre ----------
select set_config('request.jwt.claims', '{"sub": "a1300000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
select throws_like(
  $$ select public.repondre_appel_keyli((select id from appel), true) $$,
  '%introuvable%', 'L''appelant ne décroche pas à la place de l''appelé');

select set_config('request.jwt.claims', '{"sub": "a1300000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select is((select count(*)::int from public.appels_keyli), 1, 'L''appelé voit l''appel');
select is((public.repondre_appel_keyli((select id from appel), true)).statut, 'en_cours', 'Décroché');
select is((public.terminer_appel_keyli((select id from appel))).statut, 'termine', 'Raccroché');
select is((public.terminer_appel_keyli((select id from appel))).statut, 'termine',
  'Raccrocher deux fois ne change rien');

-- ---------- Sonnerie sans réponse ----------
select set_config('request.jwt.claims', '{"sub": "a1300000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
delete from appel;
insert into appel select (public.lancer_appel_keyli('a1300000-0000-0000-0000-00000000000a',
                                                    'a1300000-0000-0000-0000-0000000000b1')).id;
set local role postgres;
update public.appels_keyli set created_at = now() - interval '1 minute' where id = (select id from appel);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a1300000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select is((public.repondre_appel_keyli((select id from appel), true)).statut, 'manque',
  'Trop tard pour décrocher après 45 s');
select is((select statut from public.appels_keyli where id = (select id from appel)), 'manque', 'Appel manqué');

-- ---------- Blocage ----------
set local role postgres;
insert into public.blocages_keyli (bloqueur_id, bloque_id)
values ('a1300000-0000-0000-0000-00000000000a', 'a1300000-0000-0000-0000-00000000000b');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a1300000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
select throws_like(
  $$ select public.lancer_appel_keyli('a1300000-0000-0000-0000-00000000000a', 'a1300000-0000-0000-0000-0000000000b1') $$,
  '%bloqué%', 'Pas d''appel entre comptes bloqués');

-- ---------- Suppression de compte ----------
set local role postgres;
update public.profiles_keyli set compte_supprime_le = now() where user_id = 'a1300000-0000-0000-0000-00000000000b';
select is((select count(*)::int from public.appels_keyli
            where 'a1300000-0000-0000-0000-00000000000b' in (appelant_id, appele_id)), 0,
  'Compte supprimé : ses appels sont effacés');

select * from finish();
rollback;
