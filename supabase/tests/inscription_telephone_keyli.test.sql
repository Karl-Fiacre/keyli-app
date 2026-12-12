-- Inscription par numéro mobile ivoirien (migration
-- 20261212120000_inscription_telephone_keyli.sql).
begin;
create extension if not exists pgtap with schema extensions;

set local role postgres;
set local search_path = "$user", public, extensions;

select plan(9);

insert into auth.users (id, email, phone, raw_user_meta_data) values
  ('e1200000-0000-0000-0000-000000000001', null, '2250701020304',
   '{"role_keyli": "owner", "first_name": "Awa", "last_name": "Koné", "phone": "+2250102030405"}');

select is((select email from public.profiles_keyli where user_id = 'e1200000-0000-0000-0000-000000000001'),
  null, 'Un compte ouvert avec un numéro n''a pas d''adresse email');
select is((select phone from public.profiles_keyli where user_id = 'e1200000-0000-0000-0000-000000000001'),
  '+2250701020304', 'Le numéro vérifié l''emporte sur celui des métadonnées');
select is((select role_keyli::text from public.profiles_keyli where user_id = 'e1200000-0000-0000-0000-000000000001'),
  'owner', 'Le rôle choisi est conservé');

select throws_ok(
  $$ insert into auth.users (id, phone) values ('e1200000-0000-0000-0000-000000000002', '33612345678') $$,
  '22023', null, 'Numéro étranger refusé');
select throws_ok(
  $$ insert into auth.users (id, phone) values ('e1200000-0000-0000-0000-000000000003', '2252722334455') $$,
  '22023', null, 'Numéro fixe ivoirien refusé');
select throws_ok(
  $$ insert into auth.users (id, phone, raw_user_meta_data)
     values ('e1200000-0000-0000-0000-000000000004', '2250501020304', '{"role_keyli": "admin"}') $$,
  '22023', null, 'Aucun administrateur par numéro');

-- Paiement : adresse exigée (Paystack)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "e1200000-0000-0000-0000-000000000001", "role": "authenticated", "aal": "aal1"}', true);
select throws_like(
  $$ select * from public.initier_paiement_keyli((select id from public.plans_keyli where code = 'proprietaire')) $$,
  '%adresse email%', 'Payer un forfait exige une adresse email');

set local role postgres;
update auth.users set email = 'awa@test.local' where id = 'e1200000-0000-0000-0000-000000000001';
select is((select email from public.profiles_keyli where user_id = 'e1200000-0000-0000-0000-000000000001'),
  'awa@test.local', 'L''adresse ajoutée puis confirmée arrive dans le profil');
set local role authenticated;
select lives_ok(
  $$ select * from public.initier_paiement_keyli((select id from public.plans_keyli where code = 'proprietaire')) $$,
  'Le paiement est possible une fois l''adresse ajoutée');

select * from finish();
rollback;
