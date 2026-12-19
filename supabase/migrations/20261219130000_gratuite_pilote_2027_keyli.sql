-- ============================================================
-- Gratuité du pilote prolongée (décision du porteur, 2026-12-19) :
-- tout est gratuit pour les annonceurs jusqu'au 31 décembre 2027 inclus
-- (au lieu du 28 février 2027). Remplace les 3 mois décidés le 2026-11-14.
-- Le plafond passe de 30 à 500 annonces en ligne par annonceur : il ne
-- sert plus qu'à arrêter un abus, plus personne ne doit prendre un forfait.
-- `fin` est exclue ; heure d'Abidjan = UTC.
-- ============================================================
update public.pilote_gratuite_keyli
   set fin = '2028-01-01 00:00:00+00', plafond = 500
 where id;

-- ------------------------------------------------------------
-- Correction : une annonce publiée gratuitement restait INVISIBLE des
-- visiteurs, car la lecture publique exigeait toujours un abonnement payé.
-- ------------------------------------------------------------

-- Pendant la gratuité, aucun forfait n'est exigé (lecture publique, étape
-- « forfait » du démarrage, suivi admin). Reprend 20261025120000.
create or replace function public.abonnement_en_cours_keyli(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pilote_gratuite_keyli g
     where g.id and now() >= g.debut and now() < g.fin
  ) or exists (
    select 1 from public.subscriptions_keyli s
     where s.user_id = p_user
       and s.status = 'active'
       and now() >= s.start_date and now() < s.end_date
  );
$$;

-- Annonce mise en ligne gratuitement et toujours en ligne : elle reste
-- visible après la gratuité (option A, 2026-11-14)
create function public.annonce_gratuite_en_ligne_keyli(p_property uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.property_publications_keyli pub
     where pub.property_id = p_property and pub.gratuite_pilote and pub.unpublished_at is null
  );
$$;
revoke execute on function public.annonce_gratuite_en_ligne_keyli(uuid) from public;
grant execute on function public.annonce_gratuite_en_ligne_keyli(uuid) to anon, authenticated;

alter policy "Lecture publique des annonces publiées" on public.properties_keyli
  using (archived_at is null
         and public.compte_actif_keyli(owner_id)
         and (public.abonnement_en_cours_keyli(owner_id)
              or public.annonce_gratuite_en_ligne_keyli(id)));
