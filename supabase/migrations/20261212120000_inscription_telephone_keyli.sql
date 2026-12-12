-- ============================================================
-- Inscription par numéro mobile de Côte d'Ivoire (demande du porteur,
-- 2026-12-12). Codes envoyés par SMS via Orange (fonction Edge
-- envoyer-sms-auth, docs/MODULES/auth.md).
-- ------------------------------------------------------------
--   - profiles_keyli.email devient facultatif (compte sans adresse) ;
--   - le numéro vérifié est recopié dans le profil, au format +225… ;
--   - seuls les mobiles ivoiriens (01, 05, 07) sont acceptés ;
--   - payer un forfait exige une adresse email (Paystack).
-- Publication : email OU numéro vérifié (docs/PRD_REGLES.md) — garanti par
-- Supabase Auth, qui n'ouvre aucune session avant la vérification.
-- Aucune table ni policy nouvelle.
-- ============================================================

alter table public.profiles_keyli alter column email drop not null;

comment on column public.profiles_keyli.email is
  'Copie de auth.users.email ; null pour un compte ouvert avec un numéro de téléphone.';

create or replace function public.handle_new_user_keyli()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta         jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role_demande text := nullif(v_meta ->> 'role_keyli', '');
  v_nom_agence   text := nullif(btrim(v_meta ->> 'nom_agence'), '');
  v_nom_complet  text := nullif(btrim(coalesce(v_meta ->> 'full_name', v_meta ->> 'name')), '');
  v_prenom       text := coalesce(nullif(btrim(v_meta ->> 'first_name'), ''), nullif(btrim(v_meta ->> 'given_name'), ''));
  v_nom          text := coalesce(nullif(btrim(v_meta ->> 'last_name'), ''), nullif(btrim(v_meta ->> 'family_name'), ''));
begin
  -- Compte ouvert avec un numéro : mobile ivoirien uniquement (Supabase Auth
  -- enregistre le numéro sans « + »). Refusé avant tout envoi de SMS.
  if nullif(new.phone, '') is not null and new.phone !~ '^225(01|05|07)[0-9]{8}$' then
    raise exception 'Seuls les numéros mobiles de Côte d''Ivoire sont acceptés'
      using errcode = '22023';
  end if;

  if v_role_demande is not null
     and v_role_demande not in ('user', 'owner', 'agency') then
    raise exception 'Rôle non autorisé à l''inscription : %', v_role_demande
      using errcode = '22023';
  end if;

  if v_role_demande = 'agency' and v_nom_agence is null then
    raise exception 'Le nom de l''agence est obligatoire pour inscrire une agence'
      using errcode = '22023';
  end if;

  -- Nom complet seul (Facebook) : premier mot = prénom, le reste = nom
  if v_prenom is null and v_nom is null and v_nom_complet is not null then
    v_prenom := split_part(v_nom_complet, ' ', 1);
    v_nom    := nullif(btrim(substr(v_nom_complet, length(v_prenom) + 1)), '');
  end if;

  insert into public.profiles_keyli (user_id, email, first_name, last_name, phone, role_keyli, nom_agence)
  values (
    new.id,
    nullif(new.email, ''),
    v_prenom,
    v_nom,
    coalesce('+' || nullif(new.phone, ''), nullif(v_meta ->> 'phone', '')),
    coalesce(v_role_demande, 'user')::public.user_role_keyli,
    case when v_role_demande = 'agency' then v_nom_agence end
  );
  return new;
end;
$$;

-- Paiement : adresse email exigée
create or replace function public.initier_paiement_keyli(p_plan uuid)
returns table (reference text, montant numeric, devise text, email text, plan_code text,
               montant_forfait numeric, montant_depassements numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_prof  public.profiles_keyli%rowtype;
  v_plan  public.plans_keyli%rowtype;
  v_ref   text;
  v_tent  uuid;
  v_dep   decimal(10,2);
begin
  if v_uid is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  select * into v_prof from public.profiles_keyli where user_id = v_uid;
  if v_prof.role_keyli not in ('owner', 'agency') then
    raise exception 'Seuls les propriétaires et les agences souscrivent un forfait' using errcode = '42501';
  end if;
  if not public.compte_actif_keyli(v_uid) then
    raise exception 'Compte suspendu' using errcode = '42501';
  end if;

  -- Paystack exige une adresse (reçu du paiement) : un compte ouvert avec un
  -- numéro de téléphone doit d'abord en ajouter une
  if v_prof.email is null then
    raise exception 'Ajoutez une adresse email à votre profil avant de payer : elle sert à recevoir le reçu'
      using errcode = '23514';
  end if;

  select * into v_plan from public.plans_keyli where id = p_plan;
  if not found or not v_plan.actif then
    raise exception 'Ce forfait n''est pas proposé' using errcode = '23514';
  end if;
  if v_prof.role_keyli = 'agency' and v_plan.code = 'proprietaire' then
    raise exception 'Un compte agence ne peut pas souscrire au forfait Propriétaire' using errcode = '23514';
  end if;

  v_ref := 'KEYLI-' || replace(gen_random_uuid()::text, '-', '');

  insert into public.payment_attempts_keyli (user_id, email, plan_id, amount, status, paystack_reference)
  values (v_uid, v_prof.email, v_plan.id, v_plan.prix_mensuel, 'initiated', v_ref)
  returning id into v_tent;

  -- Dépassements impayés rattachés à ce paiement, sauf ceux déjà inclus
  -- dans un autre paiement en cours de moins de 2 heures (page Paystack
  -- encore ouverte) : ils ne sont jamais facturés deux fois.
  with inclus as (
    update public.depassements_cycle_keyli d
       set tentative_id = v_tent
     where d.user_id = v_uid and d.statut = 'a_payer'
       and (d.tentative_id is null or not exists (
             select 1 from public.payment_attempts_keyli t
              where t.id = d.tentative_id and t.status = 'initiated'
                and t.created_at > now() - interval '2 hours'))
    returning d.montant as montant_cycle
  )
  select coalesce(sum(i.montant_cycle), 0) into v_dep from inclus i;

  update public.payment_attempts_keyli
     set amount = v_plan.prix_mensuel + v_dep, montant_depassements = v_dep
   where id = v_tent;

  return query select v_ref, v_plan.prix_mensuel + v_dep, 'XOF'::text, v_prof.email, v_plan.code,
                      v_plan.prix_mensuel, v_dep;
end;
$$;
