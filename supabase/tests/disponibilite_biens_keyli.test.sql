-- Tests de la disponibilité des biens (migration
-- 20261222120000_disponibilite_biens_keyli) — exécutés par `npm run db:test`
-- (pgTAP). Transaction annulée.
begin;
create extension if not exists pgtap with schema extensions;

set local role postgres;
set local search_path = "$user", public, extensions;

select plan(41);

-- H annonceur abonné ; V chercheur
insert into auth.users (id, email, raw_user_meta_data) values
  ('d1500000-0000-0000-0000-000000000001', 'h-dispo@test.local', '{"role_keyli": "owner"}'),
  ('d1500000-0000-0000-0000-000000000002', 'v-dispo@test.local', '{"role_keyli": "user"}');

insert into public.subscriptions_keyli (user_id, plan_id, amount, start_date, end_date)
select 'd1500000-0000-0000-0000-000000000001', p.id, p.prix_mensuel, now() - interval '1 day', now() + interval '1 month'
  from public.plans_keyli p where p.code = 'proprietaire';

create function pg_temp.connecter(uid text) returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;
create function pg_temp.photo() returns text
language sql volatile as $$
  select 'https://res.cloudinary.com/' || public.cloudinary_cloud_keyli()
      || '/image/upload/keyli/annonces/' || (select auth.uid())::text || '/' || gen_random_uuid()::text || '.jpg';
$$;
grant execute on function pg_temp.photo() to authenticated;
create function pg_temp.j(n integer) returns date
language sql stable as $$ select (now() at time zone 'Africa/Abidjan')::date + n $$;
grant execute on function pg_temp.j(integer) to anon, authenticated;
-- Nombre de fois où l'annonce figure dans la recherche
create function pg_temp.trouvee(cle text) returns integer
language sql stable as $$
  select count(*)::int from public.rechercher_annonces_keyli(p_limite => 50) r where r.id = current_setting(cle)::uuid $$;
grant execute on function pg_temp.trouvee(text) to anon, authenticated;

set local role authenticated;
select pg_temp.connecter('d1500000-0000-0000-0000-000000000001');
select set_config('test.villa', public.publier_annonce_keyli(
  'Villa à vendre', 'villa', 'a_vendre', 90000000, 'Abidjan', 5.35, -3.98, array[pg_temp.photo()])::text, true);
select set_config('test.appart', public.publier_annonce_keyli(
  'Résidence meublée', 'appartement', 'a_louer', 30000, 'Abidjan', 5.36, -3.99, array[pg_temp.photo()],
  p_sejour_court => true)::text, true);
select set_config('test.hotel', public.publier_annonce_keyli(
  'Hôtel du Plateau', 'hotel', 'a_louer', 50000, 'Abidjan', 5.32, -4.02, array[pg_temp.photo()])::text, true);
insert into public.types_chambres_keyli (property_id, nom, quantite, prix_nuit, voyageurs_max)
values (current_setting('test.hotel')::uuid, 'Double', 3, 25000, 2);
select set_config('test.double', (select id::text from public.types_chambres_keyli
  where property_id = current_setting('test.hotel')::uuid), true);

-- ------------------------------------------------------------
-- Indisponible, puis de nouveau disponible
-- ------------------------------------------------------------
select is(pg_temp.trouvee('test.appart'), 1, 'Une annonce publiée est au catalogue');
select throws_ok(
  $$ update public.properties_keyli set disponibilite = 'indisponible' where id = current_setting('test.appart')::uuid $$,
  '42501', null, 'Pas d''écriture directe de la disponibilité');

select pg_temp.connecter('d1500000-0000-0000-0000-000000000002');
select throws_ok(
  $$ select public.changer_disponibilite_keyli(current_setting('test.appart')::uuid, 'indisponible') $$,
  '42501', 'Annonce introuvable', 'Un autre compte ne change pas la disponibilité');
insert into public.favorites_keyli (user_id, property_id) values
  (auth.uid(), current_setting('test.villa')::uuid), (auth.uid(), current_setting('test.appart')::uuid);

select pg_temp.connecter('d1500000-0000-0000-0000-000000000001');
select lives_ok(
  $$ select public.changer_disponibilite_keyli(current_setting('test.appart')::uuid, 'indisponible') $$,
  'L''annonceur rend son bien indisponible');
select throws_ok(
  $$ select public.changer_disponibilite_keyli(current_setting('test.appart')::uuid, 'vendu') $$,
  '23514', 'Seul un bien à vendre peut être marqué vendu', 'Une location ne se vend pas');
select is(pg_temp.trouvee('test.appart'), 0, 'Indisponible : hors catalogue, même pour son annonceur');
select is((select count(*)::int from public.property_publications_keyli
            where property_id = current_setting('test.appart')::uuid and unpublished_at is null),
  1, 'Indisponible : la mise en ligne continue de compter dans le forfait');

select pg_temp.connecter('d1500000-0000-0000-0000-000000000002');
select is(pg_temp.trouvee('test.appart'), 0, 'Indisponible : hors du catalogue des chercheurs');
select is((select disponibilite::text from public.properties_keyli where id = current_setting('test.appart')::uuid),
  'indisponible', 'La fiche reste lisible (lien, favori) avec sa mention');
select is((select motif from public.devis_sejour_keyli(
  current_setting('test.appart')::uuid, null, pg_temp.j(10), pg_temp.j(12), 1)),
  'Indisponible pour le moment', 'Aucun devis sur un bien indisponible');
select throws_ok(
  $$ select public.demander_reservation_keyli(current_setting('test.appart')::uuid, null, pg_temp.j(10), pg_temp.j(12), 1) $$,
  '23514', 'Indisponible pour le moment', 'Aucune réservation d''un bien indisponible');
select is((select count(*)::int from public.recommandations_keyli(30) where id = current_setting('test.appart')::uuid),
  0, 'Indisponible : absent des suggestions');

select pg_temp.connecter('d1500000-0000-0000-0000-000000000001');
select lives_ok(
  $$ select public.changer_disponibilite_keyli(current_setting('test.appart')::uuid, 'disponible') $$,
  'L''annonceur remet son bien disponible');
select is((select count(*)::int from public.property_publications_keyli
            where property_id = current_setting('test.appart')::uuid),
  1, 'Le retour au catalogue n''est pas une nouvelle publication');
set local role anon;
select is(pg_temp.trouvee('test.appart'), 1, 'De nouveau disponible : revenu au catalogue des visiteurs');
set local role authenticated;

-- ------------------------------------------------------------
-- Vendu
-- ------------------------------------------------------------
select pg_temp.connecter('d1500000-0000-0000-0000-000000000001');
select lives_ok(
  $$ select public.changer_disponibilite_keyli(current_setting('test.villa')::uuid, 'vendu') $$,
  'L''annonceur marque sa villa vendue');
select is((select disponibilite::text from public.properties_keyli where id = current_setting('test.villa')::uuid),
  'vendu', 'L''annonceur voit toujours son bien vendu');
select is((select count(*)::int from public.property_publications_keyli
            where property_id = current_setting('test.villa')::uuid and unpublished_at is null),
  0, 'Vendu : la mise en ligne est close');
select throws_ok(
  $$ update public.properties_keyli set archived_at = null where id = current_setting('test.villa')::uuid $$,
  '23514', null, 'Un bien vendu ne se republie pas sans passer par la remise en vente');
select throws_ok(
  $$ select public.changer_disponibilite_keyli(current_setting('test.villa')::uuid, 'indisponible') $$,
  '23514', null, 'Vendu vers indisponible refusé');

select pg_temp.connecter('d1500000-0000-0000-0000-000000000002');
select is(pg_temp.trouvee('test.villa'), 0, 'Vendu : absent de la recherche');
select is((select count(*)::int from public.properties_keyli where id = current_setting('test.villa')::uuid),
  0, 'Vendu : fiche invisible des chercheurs, même par lien ou favori');
select is((select count(*)::int from public.property_media_keyli where property_id = current_setting('test.villa')::uuid),
  0, 'Vendu : photos invisibles');
set local role anon;
select is((select count(*)::int from public.properties_keyli where id = current_setting('test.villa')::uuid),
  0, 'Vendu : fiche invisible des visiteurs');
set local role authenticated;

select pg_temp.connecter('d1500000-0000-0000-0000-000000000001');
select lives_ok(
  $$ select public.changer_disponibilite_keyli(current_setting('test.villa')::uuid, 'disponible') $$,
  'Vente annulée : remise en vente');
select is((select count(*)::int from public.property_publications_keyli
            where property_id = current_setting('test.villa')::uuid),
  2, 'La remise en vente compte comme une nouvelle mise en ligne');
select is(pg_temp.trouvee('test.villa'), 1, 'Remis en vente : revenu au catalogue');

-- ------------------------------------------------------------
-- Nuits fermées : logement entier
-- ------------------------------------------------------------
select lives_ok(
  $$ insert into public.fermetures_sejour_keyli (property_id, date_debut, date_fin)
     values (current_setting('test.appart')::uuid, pg_temp.j(10), pg_temp.j(13)) $$,
  'L''hôte ferme des nuits de sa résidence');
select throws_ok(
  $$ insert into public.fermetures_sejour_keyli (property_id, date_debut, date_fin)
     values (current_setting('test.villa')::uuid, pg_temp.j(10), pg_temp.j(13)) $$,
  '23514', null, 'Pas de dates à fermer hors séjour court');

select pg_temp.connecter('d1500000-0000-0000-0000-000000000002');
select is((select motif from public.devis_sejour_keyli(
  current_setting('test.appart')::uuid, null, pg_temp.j(11), pg_temp.j(14), 1)),
  'Ces dates ne sont plus disponibles', 'Nuits fermées : non réservables');
select is((select count(*)::int from public.rechercher_annonces_keyli(
  p_arrivee => pg_temp.j(11), p_depart => pg_temp.j(12)) where id = current_setting('test.appart')::uuid),
  0, 'Nuits fermées : absent de la recherche à ces dates');
select is((select count(*)::int from public.rechercher_annonces_keyli(
  p_arrivee => pg_temp.j(13), p_depart => pg_temp.j(15)) where id = current_setting('test.appart')::uuid),
  1, 'Libre dès le jour de réouverture');
select is((select count(*)::int from public.fermetures_sejour_keyli),
  0, 'Un chercheur ne lit pas les fermetures');
select throws_ok(
  $$ insert into public.fermetures_sejour_keyli (property_id, date_debut, date_fin)
     values (current_setting('test.appart')::uuid, pg_temp.j(20), pg_temp.j(21)) $$,
  '42501', null, 'Un autre compte ne ferme pas de nuits');

-- ------------------------------------------------------------
-- Nuits fermées : chambres d'hôtel
-- ------------------------------------------------------------
select pg_temp.connecter('d1500000-0000-0000-0000-000000000001');
insert into public.fermetures_sejour_keyli (property_id, chambre_id, date_debut, date_fin, nb_chambres)
values (current_setting('test.hotel')::uuid, current_setting('test.double')::uuid, pg_temp.j(10), pg_temp.j(12), 2);
select is((select restantes from public.devis_sejour_keyli(
  current_setting('test.hotel')::uuid, current_setting('test.double')::uuid, pg_temp.j(10), pg_temp.j(12), 1, 1)),
  1, 'Hôtel : 2 chambres prises sur 3, il en reste une');
select throws_ok(
  $$ insert into public.fermetures_sejour_keyli (property_id, chambre_id, date_debut, date_fin, nb_chambres)
     values (current_setting('test.hotel')::uuid, current_setting('test.double')::uuid, pg_temp.j(10), pg_temp.j(12), 4) $$,
  '23514', null, 'Pas plus de chambres fermées que de chambres');
select throws_ok(
  $$ insert into public.fermetures_sejour_keyli (property_id, date_debut, date_fin)
     values (current_setting('test.hotel')::uuid, pg_temp.j(10), pg_temp.j(12)) $$,
  '23514', null, 'Hôtel : type de chambre obligatoire');
delete from public.fermetures_sejour_keyli where property_id = current_setting('test.hotel')::uuid;
select is((select restantes from public.devis_sejour_keyli(
  current_setting('test.hotel')::uuid, current_setting('test.double')::uuid, pg_temp.j(10), pg_temp.j(12), 1, 1)),
  3, 'Nuits rouvertes : les 3 chambres sont de nouveau libres');

-- Toutes les chambres indisponibles : l'hôtel quitte le catalogue
update public.types_chambres_keyli set actif = false where id = current_setting('test.double')::uuid;
set local role anon;
select is(pg_temp.trouvee('test.hotel'), 0, 'Aucune chambre ouverte : hôtel hors catalogue');
set local role authenticated;
select pg_temp.connecter('d1500000-0000-0000-0000-000000000001');
update public.types_chambres_keyli set actif = true where id = current_setting('test.double')::uuid;
set local role anon;
select is(pg_temp.trouvee('test.hotel'), 1, 'Une chambre rouverte : hôtel revenu au catalogue');
select throws_ok(
  $$ select public.changer_disponibilite_keyli(current_setting('test.hotel')::uuid, 'indisponible') $$,
  '42501', null, 'Un visiteur ne change rien');

select * from finish();
rollback;
