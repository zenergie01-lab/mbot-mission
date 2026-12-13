-- =====================================================================
--  Le Hacker du Village — parties en ligne (Supabase auto-hébergé)
--  À coller dans Supabase Studio > SQL Editor, puis « Run ».
--  Le script peut être relancé sans risque (idempotent).
--
--  Rôle : remplace le « relais de classe » (node relais-classe.js) quand les
--  postes ne se voient pas sur le réseau du collège. Le serveur ne fait que
--  ranger les messages : toute la logique du jeu tourne sur l'écran du prof.
--
--  Données minimales (RGPD) : prénom ou pseudo + contenu de la partie.
--  Pas de nom de famille, pas d'e-mail, pas d'adresse IP réelle.
--  Effacement automatique : 6 heures après la dernière action.
--
--  Sécurité : la table est dans le schéma « village », invisible depuis l'API.
--  Le site n'a accès qu'à une fonction : public.village_relais.
-- =====================================================================

create schema if not exists village;

create table if not exists village.salles (
  code     text primary key check (code ~ '^[A-Z0-9]{4}$'),
  mj_cle   text not null,                              -- clé secrète de l'écran prof
  joueurs  jsonb not null default '{}'::jsonb,         -- pid -> {name, key}
  boite    jsonb not null default '[]'::jsonb,         -- messages des élèves, dans l'ordre
  pub      jsonb,                                      -- état public publié par le prof
  priv     jsonb not null default '{}'::jsonb,         -- pid -> état secret (rôle…)
  cree_le  timestamptz not null default now(),
  maj_le   timestamptz not null default now()
);

alter table village.salles enable row level security;
revoke all on schema village from public;
revoke all on all tables in schema village from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema village from anon, authenticated';
    execute 'revoke all on all tables in schema village from anon, authenticated';
  end if;
end $$;

-- Une seule porte d'entrée. Réponse : {"s": code HTTP, "b": corps}
create or replace function public.village_relais(p_op text, p_code text, p_data jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = village, pg_temp
as $$
declare
  v_code  text := upper(btrim(coalesce(p_code, '')));
  v_data  jsonb := coalesce(p_data, '{}'::jsonb);
  r       village.salles;
  v_tok   text;
  v_pid   text;
  v_name  text;
  v_after integer;
begin
  if p_op = 'ping' then
    return jsonb_build_object('s', 200, 'b', jsonb_build_object('ok', true));
  end if;
  if v_code !~ '^[A-Z0-9]{4}$' then
    return jsonb_build_object('s', 400, 'b', jsonb_build_object('error', 'Code de village invalide (4 caractères).'));
  end if;

  -- Créer un village (écran prof)
  if p_op = 'create' then
    delete from village.salles where maj_le < now() - interval '6 hours';
    if (select count(*) from village.salles) >= 500 then
      return jsonb_build_object('s', 503, 'b', jsonb_build_object('error', 'Trop de parties en cours, réessayer plus tard.'));
    end if;
    v_tok := replace(gen_random_uuid()::text, '-', '');
    insert into village.salles (code, mj_cle) values (v_code, v_tok) on conflict (code) do nothing;
    if not found then
      return jsonb_build_object('s', 409, 'b', jsonb_build_object('error', 'Code déjà utilisé.'));
    end if;
    return jsonb_build_object('s', 200, 'b', jsonb_build_object('mjKey', v_tok));
  end if;

  if p_op in ('join', 'action', 'publish') then
    select * into r from village.salles where code = v_code for update;
  elsif p_op in ('inbox', 'state') then
    select * into r from village.salles where code = v_code;
  else
    return jsonb_build_object('s', 400, 'b', jsonb_build_object('error', 'Opération inconnue.'));
  end if;
  if not found or r.maj_le < now() - interval '6 hours' then
    return jsonb_build_object('s', 404, 'b', jsonb_build_object('error', 'Code de village inconnu.'));
  end if;

  -- Un élève rejoint la salle d'attente
  if p_op = 'join' then
    v_name := left(regexp_replace(btrim(coalesce(v_data->>'name', '')), '\s+', ' ', 'g'), 20);
    if v_name = '' then
      return jsonb_build_object('s', 400, 'b', jsonb_build_object('error', 'Prénom ou pseudo manquant.'));
    end if;
    if r.pub is not null then
      return jsonb_build_object('s', 409, 'b', jsonb_build_object('error', 'La partie a déjà commencé.'));
    end if;
    if exists (select 1 from jsonb_each(r.joueurs) j where lower(j.value->>'name') = lower(v_name)) then
      return jsonb_build_object('s', 409, 'b', jsonb_build_object('error', 'Ce nom est déjà pris.'));
    end if;
    if (select count(*) from jsonb_object_keys(r.joueurs)) >= 30 then
      return jsonb_build_object('s', 409, 'b', jsonb_build_object('error', 'Village complet (30 joueurs).'));
    end if;
    v_pid := 'u' || left(replace(gen_random_uuid()::text, '-', ''), 8);
    v_tok := replace(gen_random_uuid()::text, '-', '');
    update village.salles set
      joueurs = joueurs || jsonb_build_object(v_pid, jsonb_build_object('name', v_name, 'key', v_tok)),
      boite   = boite || jsonb_build_array(jsonb_build_object('pid', v_pid, 'action', jsonb_build_object('type', 'join', 'name', v_name))),
      maj_le  = now()
    where code = v_code;
    return jsonb_build_object('s', 200, 'b', jsonb_build_object('pid', v_pid, 'key', v_tok));
  end if;

  -- Un élève joue (nuit ou vote)
  if p_op = 'action' then
    if coalesce(r.joueurs->(v_data->>'pid')->>'key', '') = '' or r.joueurs->(v_data->>'pid')->>'key' <> coalesce(v_data->>'key', '') then
      return jsonb_build_object('s', 403, 'b', jsonb_build_object('error', 'Joueur inconnu.'));
    end if;
    if jsonb_typeof(v_data->'action') <> 'object' or length((v_data->'action')::text) > 4000 then
      return jsonb_build_object('s', 400, 'b', jsonb_build_object('error', 'Action invalide.'));
    end if;
    if jsonb_array_length(r.boite) >= 3000 then
      return jsonb_build_object('s', 409, 'b', jsonb_build_object('error', 'Partie trop longue.'));
    end if;
    update village.salles set
      boite  = boite || jsonb_build_array(jsonb_build_object('pid', v_data->>'pid', 'action', v_data->'action')),
      maj_le = now()
    where code = v_code;
    return jsonb_build_object('s', 200, 'b', jsonb_build_object('ok', true));
  end if;

  -- L'écran prof relève les messages
  if p_op = 'inbox' then
    if coalesce(v_data->>'mj', '') <> r.mj_cle then
      return jsonb_build_object('s', 403, 'b', jsonb_build_object('error', 'Réservé au professeur.'));
    end if;
    v_after := case when coalesce(v_data->>'after', '') ~ '^\d{1,6}$' then (v_data->>'after')::integer else 0 end;
    return jsonb_build_object('s', 200, 'b', jsonb_build_object('items',
      coalesce((select jsonb_agg(e order by o) from jsonb_array_elements(r.boite) with ordinality t(e, o) where o > v_after), '[]'::jsonb)));
  end if;

  -- L'écran prof publie l'état de la partie
  if p_op = 'publish' then
    if coalesce(v_data->>'mj', '') <> r.mj_cle then
      return jsonb_build_object('s', 403, 'b', jsonb_build_object('error', 'Réservé au professeur.'));
    end if;
    update village.salles set pub = v_data->'pub', priv = coalesce(v_data->'priv', '{}'::jsonb), maj_le = now()
    where code = v_code;
    return jsonb_build_object('s', 200, 'b', jsonb_build_object('ok', true));
  end if;

  -- Un élève lit l'état (public + son secret)
  if coalesce(r.joueurs->(v_data->>'pid')->>'key', '') = '' or r.joueurs->(v_data->>'pid')->>'key' <> coalesce(v_data->>'key', '') then
    return jsonb_build_object('s', 403, 'b', jsonb_build_object('error', 'Joueur inconnu.'));
  end if;
  return jsonb_build_object('s', 200, 'b', jsonb_build_object('pub', r.pub, 'priv', r.priv->(v_data->>'pid')));
end;
$$;

revoke all on function public.village_relais(text, text, jsonb) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function public.village_relais(text, text, jsonb) to anon';
  end if;
end $$;

-- Recharger le cache de l'API (sinon la fonction peut rester « introuvable » quelques minutes)
notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------
-- Requêtes utiles (à lancer à la main si besoin)
--   Parties en cours :   select code, (select count(*) from jsonb_object_keys(joueurs)) as joueurs, cree_le, maj_le from village.salles order by maj_le desc;
--   Tout effacer :       delete from village.salles;
-- ---------------------------------------------------------------------
