-- Accès à la console par niveau (20261220120000_acces_console_keyli.sql)
begin;
create extension if not exists pgtap with schema extensions;
set local role postgres;
set local search_path = "$user", public, extensions;
select plan(44);

-- 5a super_admin, ad admin, 7e terrain (Bouaké), 9e personnel, 01 et 02
-- annonceurs (Bouaké, Abidjan), 03 sans annonce
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('a2000000-0000-0000-0000-00000000005a', 'ac-sa@test.local', now(), '{}'),
  ('a2000000-0000-0000-0000-0000000000ad', 'ac-ad@test.local', now(), '{}'),
  ('a2000000-0000-0000-0000-00000000007e', 'ac-te@test.local', now(), '{"role_keyli": "owner"}'),
  ('a2000000-0000-0000-0000-00000000009e', 'ac-pe@test.local', now(), '{}'),
  ('a2000000-0000-0000-0000-000000000001', 'ac-bke@test.local', now(), '{"role_keyli": "owner"}'),
  ('a2000000-0000-0000-0000-000000000002', 'ac-abj@test.local', now(), '{"role_keyli": "owner"}'),
  ('a2000000-0000-0000-0000-000000000003', 'ac-nul@test.local', now(), '{"role_keyli": "owner"}');
update public.profiles_keyli set role_keyli = 'super_admin' where user_id = 'a2000000-0000-0000-0000-00000000005a';
update public.profiles_keyli set role_keyli = 'admin' where user_id = 'a2000000-0000-0000-0000-0000000000ad';

insert into public.properties_keyli (id, owner_id, title, type, status, price, city, quartier_id, geolocation)
select v.id::uuid, v.o::uuid, 'Essai', 'villa', 'a_louer', 100000, c.ville, q.id,
       extensions.st_setsrid(extensions.st_makepoint(-5, 7), 4326)::extensions.geography
  from (values ('b2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'Bouaké Centre'),
               ('b2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000002', 'Plateau Centre'),
               ('b2000000-0000-0000-0000-00000000007e', 'a2000000-0000-0000-0000-00000000007e', 'Bouaké Centre')) v(id, o, q)
  join public.quartiers_keyli q on q.nom = v.q
  join public.communes_keyli c on c.id = q.commune_id;
insert into public.documents_keyli (id, user_id, property_id, doc_type, file_url) values
  ('d2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'acd', 'ac/bke-acd.pdf'),
  ('d2000000-0000-0000-0000-000000000011', 'a2000000-0000-0000-0000-000000000001', null, 'extrait_naissance', 'ac/bke-id.pdf'),
  ('d2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000002', 'acd', 'ac/abj-acd.pdf'),
  ('d2000000-0000-0000-0000-000000000003', 'a2000000-0000-0000-0000-000000000003', null, 'extrait_naissance', 'ac/nul-id.pdf'),
  ('d2000000-0000-0000-0000-00000000007e', 'a2000000-0000-0000-0000-00000000007e', 'b2000000-0000-0000-0000-00000000007e', 'acd', 'ac/te-acd.pdf');
insert into storage.objects (bucket_id, name) values
  ('documents_keyli', 'ac/bke-acd.pdf'), ('documents_keyli', 'ac/abj-acd.pdf');
insert into public.demandes_support_keyli (id, email, nom, sujet, message) values
  ('e2000000-0000-0000-0000-000000000001', 'x@test.local', 'Hôtel Essai', 'partenariat', 'Nous voulons devenir partenaire.');
insert into public.feedback_keyli (id, user_id, type, subject, message) values
  ('f2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'bug', 'Essai', 'Message de retour d''essai.');

create function pg_temp.connecter(uid text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
$$;
create function pg_temp.fiche(mail text, cat text, villes text[] default '{}') returns uuid language sql as $$
  select public.super_admin_enregistrer_personnel_keyli(null, 'Awa', 'Essai', '+225 07 00 00 00 00', mail, cat, 'Essai', villes, null, null);
$$;
create function pg_temp.mes_docs() returns text[] language sql as $$
  select coalesce(array_agg(fichier order by fichier), '{}')
    from public.admin_file_verification_keyli('pending', 200) where fichier like 'ac/%';
$$;

set local role authenticated;

-- ---------- Accès donné par le super_admin ----------
select pg_temp.connecter('a2000000-0000-0000-0000-00000000005a');
do $$ begin
  perform set_config('t.te', pg_temp.fiche('ac-te@test.local', 'terrain', '{Bouaké}')::text, true);
  perform set_config('t.pe', pg_temp.fiche('ac-pe@test.local', 'personnel')::text, true);
  perform set_config('t.faux', pg_temp.fiche('ac-ad@test.local', 'personnel')::text, true);
  perform set_config('t.sans', pg_temp.fiche(null, 'personnel')::text, true);
end $$;
select pg_temp.connecter('a2000000-0000-0000-0000-00000000007e');
select is_empty($$ select * from public.mon_acces_console_keyli() $$, 'Une fiche seule n''ouvre aucun accès');
select throws_ok($$ select pg_temp.mes_docs() $$, '42501', null, 'Une fiche seule ne lit aucun document');

select pg_temp.connecter('a2000000-0000-0000-0000-00000000005a');
select throws_ok($$ select public.super_admin_donner_acces_admin_keyli(current_setting('t.faux')::uuid) $$,
  '23514', null, 'Pas d''accès limité pour un admin');
select throws_ok($$ select public.super_admin_donner_acces_admin_keyli(current_setting('t.sans')::uuid) $$,
  '23514', null, 'Email obligatoire pour l''accès');
select lives_ok($$ select public.super_admin_donner_acces_admin_keyli(current_setting('t.te')::uuid) $$, 'Accès terrain donné');
select lives_ok($$ select public.super_admin_donner_acces_admin_keyli(current_setting('t.pe')::uuid) $$, 'Accès personnel donné');
select is((select role_keyli::text from public.profiles_keyli where user_id = 'a2000000-0000-0000-0000-00000000007e'),
  'owner', 'Le rôle du compte ne change pas');

-- ---------- Terrain ----------
select pg_temp.connecter('a2000000-0000-0000-0000-00000000007e', 'aal1');
select is((select niveau from public.mon_acces_console_keyli()), 'terrain', 'Le niveau est connu avant le second facteur');
select throws_ok($$ select pg_temp.mes_docs() $$, '42501', null, 'Terrain : second facteur obligatoire');
select pg_temp.connecter('a2000000-0000-0000-0000-00000000007e');
select is(pg_temp.mes_docs(), '{ac/bke-acd.pdf,ac/bke-id.pdf,ac/te-acd.pdf}'::text[], 'Terrain : dossiers de ses villes seulement');
select is((select array_agg(name) from storage.objects where bucket_id = 'documents_keyli' and name like 'ac/%'),
  '{ac/bke-acd.pdf}'::text[], 'Terrain : fichiers de ses villes seulement');
select throws_ok($$ select public.admin_reviser_document_keyli('d2000000-0000-0000-0000-000000000002', 'approved') $$,
  '42501', null, 'Terrain : pas hors de ses villes');
select throws_ok($$ select public.admin_reviser_document_keyli('d2000000-0000-0000-0000-000000000003', 'approved') $$,
  '42501', null, 'Terrain : pas un dossier sans ville');
select throws_ok($$ select public.admin_reviser_document_keyli('d2000000-0000-0000-0000-00000000007e', 'approved') $$,
  '23514', null, 'Personne ne valide ses propres documents');
select lives_ok($$ select public.admin_reviser_document_keyli('d2000000-0000-0000-0000-000000000001', 'approved') $$,
  'Terrain : valide un bien de sa ville');
select ok((select is_verified from public.properties_keyli where id = 'b2000000-0000-0000-0000-000000000001'), 'Le bien reçoit son badge');
select throws_ok($$ select public.admin_retirer_verification_bien_keyli('b2000000-0000-0000-0000-000000000001', 'essai') $$,
  '42501', null, 'Terrain : ne retire pas un badge');
select throws_ok($$ select public.admin_suspendre_compte_keyli('a2000000-0000-0000-0000-000000000001', 'essai') $$,
  '42501', null, 'Terrain : ne suspend personne');
select is_empty($$ select id from public.demandes_support_keyli $$, 'Terrain : pas de support');
select is_empty($$ select user_id from public.profiles_keyli where user_id = 'a2000000-0000-0000-0000-000000000001' $$,
  'Terrain : pas les profils');
select throws_ok($$ select * from public.admin_indicateurs_keyli() $$, '42501', null, 'Terrain : pas le centre de contrôle');

-- ---------- Personnel ----------
select pg_temp.connecter('a2000000-0000-0000-0000-00000000009e', 'aal1');
select is_empty($$ select id from public.demandes_support_keyli $$, 'Personnel : second facteur obligatoire');
select pg_temp.connecter('a2000000-0000-0000-0000-00000000009e');
select isnt_empty($$ select id from public.demandes_support_keyli where sujet = 'partenariat' $$,
  'Personnel : lit les demandes de partenariat');
select lives_ok($$ update public.demandes_support_keyli set statut = 'en_cours' where id = 'e2000000-0000-0000-0000-000000000001' $$,
  'Personnel : suit une demande');
select lives_ok($$ update public.feedback_keyli set status = 'reviewed' where id = 'f2000000-0000-0000-0000-000000000001' $$,
  'Personnel : suit un retour');
select is((select string_agg(email, ',') from public.auteurs_retours_keyli(
  '{a2000000-0000-0000-0000-000000000001,a2000000-0000-0000-0000-000000000002}')), 'ac-bke@test.local', 'Personnel : voit seulement qui a écrit');
select throws_ok($$ select pg_temp.mes_docs() $$, '42501', null, 'Personnel : pas de vérification');
select throws_ok($$ select public.admin_reviser_document_keyli('d2000000-0000-0000-0000-000000000002', 'approved') $$,
  '42501', null, 'Personnel : ne valide rien');
select is_empty($$ select name from storage.objects where name like 'ac/%' $$, 'Personnel : aucun fichier');
select is_empty($$ select id from public.messages_keyli $$, 'Personnel : pas les messages privés');

-- ---------- Admin : l'activité, sans l'argent ni la technique ----------
select pg_temp.connecter('a2000000-0000-0000-0000-0000000000ad');
select is(cardinality(pg_temp.mes_docs()), 4, 'Admin : tous les dossiers en attente');
select ok((select encaisse_30j is null and comptes_total > 0 from public.admin_indicateurs_keyli()), 'Admin : indicateurs sans les revenus');
select throws_ok($$ select * from public.paiements_admin_keyli() $$, '42501', null, 'Admin : pas les paiements');
select throws_ok($$ select * from public.erreurs_recentes_keyli(7) $$, '42501', null, 'Admin : pas les erreurs techniques');
select throws_ok($$ select * from public.journal_equipe_keyli() $$, '42501', null, 'Admin : pas le journal complet');
select throws_ok($$ select public.super_admin_retirer_acces_admin_keyli(current_setting('t.te')::uuid) $$,
  '42501', null, 'Admin : ne gère pas les accès');

-- ---------- Super admin : tout ----------
select pg_temp.connecter('a2000000-0000-0000-0000-00000000005a');
select ok((select encaisse_30j is not null from public.admin_indicateurs_keyli()), 'Super admin : revenus');
select lives_ok($$ select * from public.paiements_admin_keyli() $$, 'Super admin : paiements');
select is((select count(*)::int from public.journal_equipe_keyli(500)
            where auteur = 'Awa Essai' and action in ('support_suivi', 'retour_suivi')), 2, 'Suivi du personnel journalisé avec son nom');
select is((select count(*)::int from public.journal_equipe_keyli(500)
            where action = 'document_approved' and objet_id = 'd2000000-0000-0000-0000-000000000001'), 1, 'Validation du terrain journalisée');

-- ---------- Retrait ----------
select lives_ok($$ select public.super_admin_statut_personnel_keyli(current_setting('t.te')::uuid, 'pause') $$, 'Mise en pause');
select is((select role_keyli::text from public.profiles_keyli where user_id = 'a2000000-0000-0000-0000-00000000007e'),
  'owner', 'Le compte garde son rôle');
select pg_temp.connecter('a2000000-0000-0000-0000-00000000007e');
select is_empty($$ select * from public.mon_acces_console_keyli() $$, 'L''accès s''arrête aussitôt');
select throws_ok($$ select pg_temp.mes_docs() $$, '42501', null, 'Plus aucun document');
select * from finish();
rollback;
