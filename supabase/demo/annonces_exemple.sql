-- Annonces d'exemple (compte « Keyli Démo »), pour les captures des vidéos et
-- visuels publicitaires. Photos Pexels. Rejouable : un titre déjà présent est ignoré.
-- Aucun déclencheur : ni alerte, ni email, ni décompte de publication.
-- Jamais de badge « Vérifié » : aucun document n'a été contrôlé.
begin;
set local session_replication_role = replica;

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Plateau Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Hôtel avec piscine au cœur du Plateau', 'hotel', 'a_louer', 45000, 'Hôtel d''affaires à deux pas des banques et des ministères : chambres climatisées, wifi, petit-déjeuner et piscine. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-4.0205, 5.3235), 4326)::extensions.geography,
    null, null, null, true, 'https://images.pexels.com/photos/37146574/pexels-photo-37146574.jpeg?auto=compress&cs=tinysrgb&w=1260', false, true, 4
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Hôtel avec piscine au cœur du Plateau')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/37146574/pexels-photo-37146574.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/14750394/pexels-photo-14750394.jpeg?auto=compress&cs=tinysrgb&w=1260', 1), ('https://images.pexels.com/photos/34496702/pexels-photo-34496702.jpeg?auto=compress&cs=tinysrgb&w=1260', 2)) m(url, n)
), chambres as (
  insert into public.types_chambres_keyli (property_id, nom, quantite, prix_nuit, voyageurs_max)
  select a.id, c.* from annonce a cross join (values ('Chambre standard', 12, 45000, 2), ('Chambre supérieure', 6, 65000, 2), ('Suite', 2, 110000, 4)) c
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('climatisation', 'parking', 'gardien', 'piscine', 'internet', 'banque');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'San-Pédro Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Hôtel jardin et piscine, proche de la plage', 'hotel', 'a_louer', 35000, 'Chambres calmes autour d''une grande piscine, restaurant sur place, à quelques minutes de la mer. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-6.638, 4.756), 4326)::extensions.geography,
    null, null, null, true, 'https://images.pexels.com/photos/1134176/pexels-photo-1134176.jpeg?auto=compress&cs=tinysrgb&w=1260', false, true, 4
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Hôtel jardin et piscine, proche de la plage')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/1134176/pexels-photo-1134176.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/30791068/pexels-photo-30791068.jpeg?auto=compress&cs=tinysrgb&w=1260', 1), ('https://images.pexels.com/photos/28011238/pexels-photo-28011238.jpeg?auto=compress&cs=tinysrgb&w=1260', 2), ('https://images.pexels.com/photos/30370494/pexels-photo-30370494.jpeg?auto=compress&cs=tinysrgb&w=1260', 3)) m(url, n)
), chambres as (
  insert into public.types_chambres_keyli (property_id, nom, quantite, prix_nuit, voyageurs_max)
  select a.id, c.* from annonce a cross join (values ('Chambre double', 10, 35000, 2), ('Chambre familiale', 4, 55000, 4)) c
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('climatisation', 'parking', 'piscine', 'jardin_cour', 'internet');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Korhogo Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Auberge avec cour fleurie', 'auberge', 'a_louer', 12000, 'Petite auberge familiale autour d''une cour ombragée. Chambres simples et propres, repas sur commande. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-5.629, 9.458), 4326)::extensions.geography,
    null, null, null, true, 'https://images.pexels.com/photos/31213888/pexels-photo-31213888.jpeg?auto=compress&cs=tinysrgb&w=1260', false, true, 2
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Auberge avec cour fleurie')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/31213888/pexels-photo-31213888.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/13871326/pexels-photo-13871326.jpeg?auto=compress&cs=tinysrgb&w=1260', 1), ('https://images.pexels.com/photos/27638174/pexels-photo-27638174.jpeg?auto=compress&cs=tinysrgb&w=1260', 2)) m(url, n)
), chambres as (
  insert into public.types_chambres_keyli (property_id, nom, quantite, prix_nuit, voyageurs_max)
  select a.id, c.* from annonce a cross join (values ('Chambre ventilée', 6, 12000, 2), ('Chambre climatisée', 4, 18000, 2)) c
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('jardin_cour', 'parking', 'marche', 'transport');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Angré'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Résidence meublée 2 pièces, wifi et climatisation', 'residence_meublee', 'a_louer', 40000, 'Deux pièces entièrement équipé pour vos séjours : salon, chambre climatisée, cuisine, wifi et ménage. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-3.989, 5.401), 4326)::extensions.geography,
    55, 2, 1, true, 'https://images.pexels.com/photos/6492402/pexels-photo-6492402.jpeg?auto=compress&cs=tinysrgb&w=1260', false, true, 3
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Résidence meublée 2 pièces, wifi et climatisation')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/6492402/pexels-photo-6492402.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/7511693/pexels-photo-7511693.jpeg?auto=compress&cs=tinysrgb&w=1260', 1), ('https://images.pexels.com/photos/28011238/pexels-photo-28011238.jpeg?auto=compress&cs=tinysrgb&w=1260', 2)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('climatisation', 'cuisine_equipee', 'internet', 'gardien', 'supermarche');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Marcory Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Résidence meublée 3 pièces de standing', 'residence_meublee', 'a_louer', 60000, 'Grand séjour ouvert sur la cuisine, deux chambres, parking et gardien jour et nuit. Idéal en famille ou en mission. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-3.984, 5.301), 4326)::extensions.geography,
    90, 3, 2, true, 'https://images.pexels.com/photos/8089172/pexels-photo-8089172.jpeg?auto=compress&cs=tinysrgb&w=1260', false, true, 5
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Résidence meublée 3 pièces de standing')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/8089172/pexels-photo-8089172.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/6636314/pexels-photo-6636314.jpeg?auto=compress&cs=tinysrgb&w=1260', 1), ('https://images.pexels.com/photos/14750394/pexels-photo-14750394.jpeg?auto=compress&cs=tinysrgb&w=1260', 2)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('climatisation', 'cuisine_equipee', 'internet', 'parking', 'gardien', 'ascenseur');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Bouaké Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Appartement meublé pour court séjour', 'residence_meublee', 'a_louer', 25000, 'Logement lumineux et complet, proche du centre-ville et des commerces. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-5.031, 7.69), 4326)::extensions.geography,
    60, 2, 1, true, 'https://images.pexels.com/photos/4320380/pexels-photo-4320380.jpeg?auto=compress&cs=tinysrgb&w=1260', false, true, 3
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Appartement meublé pour court séjour')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/4320380/pexels-photo-4320380.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/7195739/pexels-photo-7195739.jpeg?auto=compress&cs=tinysrgb&w=1260', 1), ('https://images.pexels.com/photos/27638174/pexels-photo-27638174.jpeg?auto=compress&cs=tinysrgb&w=1260', 2)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('climatisation', 'cuisine_equipee', 'internet', 'marche');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Plateau Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Plateau de bureaux 220 m² prêt à occuper', 'bureau', 'a_louer', 1800000, 'Espace ouvert cloisonné, salle de réunion équipée, fibre et groupe électrogène. Immeuble avec ascenseur et gardien. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-4.018, 5.3205), 4326)::extensions.geography,
    220, 6, 2, false, 'https://images.pexels.com/photos/36631701/pexels-photo-36631701.jpeg?auto=compress&cs=tinysrgb&w=1260', false, false, null
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Plateau de bureaux 220 m² prêt à occuper')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/36631701/pexels-photo-36631701.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/260689/pexels-photo-260689.jpeg?auto=compress&cs=tinysrgb&w=1260', 1), ('https://images.pexels.com/photos/9300765/pexels-photo-9300765.jpeg?auto=compress&cs=tinysrgb&w=1260', 2)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('climatisation', 'ascenseur', 'internet', 'groupe_electrogene', 'gardien', 'parking');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'II Plateaux'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Bureau 45 m² pour cabinet ou jeune entreprise', 'bureau', 'a_louer', 350000, 'Deux pièces climatisées avec accueil, compteur individuel, accès facile et stationnement. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-3.996, 5.369), 4326)::extensions.geography,
    45, 2, 1, false, 'https://images.pexels.com/photos/36175676/pexels-photo-36175676.jpeg?auto=compress&cs=tinysrgb&w=1260', false, false, null
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Bureau 45 m² pour cabinet ou jeune entreprise')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/36175676/pexels-photo-36175676.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/5511088/pexels-photo-5511088.jpeg?auto=compress&cs=tinysrgb&w=1260', 1)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('climatisation', 'internet', 'parking', 'transport');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Adjamé Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Local commercial avec grande vitrine', 'magasin', 'a_louer', 500000, 'Local de 80 m² en bordure de voie, fort passage, vitrine de 8 mètres et réserve. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-4.024, 5.358), 4326)::extensions.geography,
    80, 1, 1, false, 'https://images.pexels.com/photos/32367382/pexels-photo-32367382.jpeg?auto=compress&cs=tinysrgb&w=1260', false, false, null
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Local commercial avec grande vitrine')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/32367382/pexels-photo-32367382.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/4073274/pexels-photo-4073274.jpeg?auto=compress&cs=tinysrgb&w=1260', 1)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('marche', 'transport', 'banque');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Cocody Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Boutique aménagée, idéale pour la mode', 'magasin', 'a_louer', 400000, 'Boutique climatisée avec étagères, éclairage et cabine d''essayage déjà installés. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-4.002, 5.348), 4326)::extensions.geography,
    55, 1, 1, false, 'https://images.pexels.com/photos/32549954/pexels-photo-32549954.jpeg?auto=compress&cs=tinysrgb&w=1260', false, false, null
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Boutique aménagée, idéale pour la mode')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/32549954/pexels-photo-32549954.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/5531541/pexels-photo-5531541.jpeg?auto=compress&cs=tinysrgb&w=1260', 1), ('https://images.pexels.com/photos/12791209/pexels-photo-12791209.jpeg?auto=compress&cs=tinysrgb&w=1260', 2)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('climatisation', 'parking', 'supermarche');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Treichville Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Local commercial équipé en boulangerie', 'magasin', 'a_vendre', 48000000, 'Local de 120 m² avec four, vitrines et espace de vente. Clientèle de quartier installée. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-4.009, 5.301), 4326)::extensions.geography,
    120, 2, 1, false, 'https://images.pexels.com/photos/32459865/pexels-photo-32459865.jpeg?auto=compress&cs=tinysrgb&w=1260', false, false, null
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Local commercial équipé en boulangerie')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/32459865/pexels-photo-32459865.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/38456849/pexels-photo-38456849.jpeg?auto=compress&cs=tinysrgb&w=1260', 1)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('marche', 'transport', 'forage');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Songon Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Terrain de 600 m² à bâtir', 'terrain', 'a_vendre', 18000000, 'Parcelle plane et accessible en voiture, dans une zone en plein développement. Idéale pour une villa. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-4.256, 5.317), 4326)::extensions.geography,
    600, null, null, false, 'https://images.pexels.com/photos/37214905/pexels-photo-37214905.jpeg?auto=compress&cs=tinysrgb&w=1260', false, false, null
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Terrain de 600 m² à bâtir')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/37214905/pexels-photo-37214905.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/33356449/pexels-photo-33356449.jpeg?auto=compress&cs=tinysrgb&w=1260', 1)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('transport', 'ecole');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Bingerville Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Terrain de 1 000 m² en zone résidentielle', 'terrain', 'a_vendre', 35000000, 'Parcelle bornée, voisinage déjà bâti, eau et électricité à proximité. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-3.885, 5.36), 4326)::extensions.geography,
    1000, null, null, false, 'https://images.pexels.com/photos/17602526/pexels-photo-17602526.jpeg?auto=compress&cs=tinysrgb&w=1260', false, false, null
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Terrain de 1 000 m² en zone résidentielle')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/17602526/pexels-photo-17602526.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/30847664/pexels-photo-30847664.jpeg?auto=compress&cs=tinysrgb&w=1260', 1)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('ecole', 'hopital');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Yamoussoukro Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Terrain de 800 m² pour projet familial', 'terrain', 'a_vendre', 12000000, 'Grande parcelle dégagée, proche d''une voie bitumée, prête à construire. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-5.277, 6.821), 4326)::extensions.geography,
    800, null, null, false, 'https://images.pexels.com/photos/8064054/pexels-photo-8064054.jpeg?auto=compress&cs=tinysrgb&w=1260', false, false, null
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Terrain de 800 m² pour projet familial')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/8064054/pexels-photo-8064054.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/37171581/pexels-photo-37171581.jpeg?auto=compress&cs=tinysrgb&w=1260', 1)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('transport', 'marche');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'Daloa Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Villa à étage avec terrasses', 'villa', 'a_vendre', 95000000, 'Villa de 6 pièces : séjour double, cuisine équipée, 4 chambres, terrasses et garage. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-6.45, 6.878), 4326)::extensions.geography,
    280, 6, 3, false, 'https://images.pexels.com/photos/41534194/pexels-photo-41534194.jpeg?auto=compress&cs=tinysrgb&w=1260', false, false, null
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Villa à étage avec terrasses')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/41534194/pexels-photo-41534194.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/7512041/pexels-photo-7512041.jpeg?auto=compress&cs=tinysrgb&w=1260', 1), ('https://images.pexels.com/photos/19899084/pexels-photo-19899084.jpeg?auto=compress&cs=tinysrgb&w=1260', 2)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('parking', 'balcon_terrasse', 'cuisine_equipee', 'forage');

with lieu as (
  select q.id, c.ville from public.quartiers_keyli q join public.communes_keyli c on c.id = q.commune_id where q.nom = 'San-Pédro Centre'
), annonce as (
  insert into public.properties_keyli (owner_id, title, type, status, price, description, city, quartier_id, geolocation,
    area_m2, rooms, bathrooms, furnished, main_image_url, is_verified, sejour_court, voyageurs_max)
  select '6e6191c0-c648-4468-ab70-3f5a4d2b689d', 'Appartement 3 pièces lumineux', 'appartement', 'a_louer', 180000, 'Séjour lumineux, deux chambres, cuisine équipée, dans un quartier calme proche du marché. (Annonce d''exemple Keyli.)', l.ville, l.id,
    extensions.st_setsrid(extensions.st_makepoint(-6.643, 4.749), 4326)::extensions.geography,
    75, 3, 1, false, 'https://images.pexels.com/photos/7512041/pexels-photo-7512041.jpeg?auto=compress&cs=tinysrgb&w=1260', false, false, null
  from lieu l
  where not exists (select 1 from public.properties_keyli p where p.owner_id = '6e6191c0-c648-4468-ab70-3f5a4d2b689d' and p.title = 'Appartement 3 pièces lumineux')
  returning id
), medias as (
  insert into public.property_media_keyli (property_id, url, media_type, order_index)
  select a.id, m.url, 'image', m.n from annonce a cross join (values ('https://images.pexels.com/photos/7512041/pexels-photo-7512041.jpeg?auto=compress&cs=tinysrgb&w=1260', 0), ('https://images.pexels.com/photos/19899084/pexels-photo-19899084.jpeg?auto=compress&cs=tinysrgb&w=1260', 1), ('https://images.pexels.com/photos/7195739/pexels-photo-7195739.jpeg?auto=compress&cs=tinysrgb&w=1260', 2)) m(url, n)
)
insert into public.property_avantages_keyli (property_id, avantage_id)
select a.id, v.id from annonce a join public.avantages_keyli v on v.code in ('cuisine_equipee', 'marche', 'ecole');
commit;
