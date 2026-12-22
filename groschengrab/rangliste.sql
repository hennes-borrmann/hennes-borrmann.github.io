-- =====================================================================
-- GROSCHENGRAB · Rangliste für Supabase (PostgreSQL 15 oder neuer)
-- Einmal komplett in den SQL-Editor kopieren und ausführen. Das Skript
-- darf beliebig oft laufen, vorhandene Einträge bleiben erhalten.
--
-- Von außen sind nur drei Funktionen erreichbar: melden, lesen, löschen.
-- Die Tabellen selbst sind für die öffentlichen Rollen gesperrt.
-- =====================================================================

create table if not exists public.gg_rang (
  id        bigint generated always as identity primary key,
  geheim    text not null unique,              -- nur der Hash, nie der Schlüssel des Spielers
  name      text not null,
  wert      double precision not null default 0,
  runden    bigint not null default 0,         -- Spiele insgesamt, Grundlage der Wochenwertung
  woche     date not null,                     -- Montag der laufenden Wertung (deutsche Zeit)
  woche_n   bigint not null default 0,
  zeiten    jsonb not null default '{}'::jsonb, -- Stadt 0 bis 5 -> beste Zeit in Sekunden
  stadt     smallint not null default 0,
  lvl       smallint not null default 1,
  neu       timestamptz not null default now(),
  gemeldet  timestamptz not null default now()
);
create unique index if not exists gg_rang_name  on public.gg_rang (lower(name));
create index        if not exists gg_rang_wert  on public.gg_rang (wert desc);
create index        if not exists gg_rang_woche on public.gg_rang (woche, woche_n desc);
create index        if not exists gg_rang_neu   on public.gg_rang (neu);

-- Namen, die eines dieser Wörter enthalten, werden abgelehnt. Frei erweiterbar, klein geschrieben.
create table if not exists public.gg_sperre (wort text primary key);
insert into public.gg_sperre values ('admin'), ('hitler'), ('nazi') on conflict do nothing;

alter table public.gg_rang   enable row level security;
alter table public.gg_sperre enable row level security;
revoke all on public.gg_rang, public.gg_sperre from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Stand melden (legt beim ersten Mal den Eintrag an, ändert auch den Namen)
-- ---------------------------------------------------------------------
create or replace function public.gg_melden(
  p_geheim text, p_name text, p_wert double precision, p_runden bigint,
  p_zeiten jsonb, p_stadt int, p_lvl int
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  h     text;
  n     text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  mo    date := date_trunc('week', now() at time zone 'Europe/Berlin')::date;
  a     public.gg_rang;
  z     jsonb := '{}'::jsonb;
  k     text;
  v     numeric;
  sek   double precision;
  plus  bigint;
begin
  if p_geheim is null or p_geheim !~ '^[0-9a-f]{48}$' then
    return jsonb_build_object('ok', false, 'why', 'Ungültiger Schlüssel.');
  end if;
  if n !~ '^[A-Za-z0-9À-ÖØ-öø-ɏ][A-Za-z0-9À-ÖØ-öø-ɏ ._-]{1,13}$'
     or exists (select 1 from public.gg_sperre s where position(s.wort in lower(n)) > 0) then
    return jsonb_build_object('ok', false, 'why', 'Dieser Name geht nicht.');
  end if;
  -- Unendlich und NaN fallen hier mit durch: NaN gilt in PostgreSQL als größte Zahl
  if p_wert is null or p_runden is null or p_wert < 0 or p_wert > 1e30 or p_runden < 0 or p_runden > 1000000000
     or p_wert > 1e12 + 1e-11 * power(p_runden::double precision, 5.5) then
    return jsonb_build_object('ok', false, 'why', 'Dieser Stand passt nicht zu den gespielten Runden.');
  end if;

  h := encode(sha256(convert_to(p_geheim, 'UTF8')), 'hex');
  select * into a from public.gg_rang r where r.geheim = h for update;

  -- Bestzeiten: nur Stadt 0 bis 5, nur Zeiten, die im Spiel zu schaffen sind
  if a.id is not null then z := a.zeiten; end if;
  if jsonb_typeof(p_zeiten) = 'object' then
    for i in 0..5 loop
      k := i::text;
      if jsonb_typeof(p_zeiten -> k) = 'number' then
        v := trunc((p_zeiten ->> k)::numeric);
        if v between (case when i = 0 then 2400 else 3600 end) and 100000000
           and (z -> k is null or v < (z ->> k)::numeric) then
          z := z || jsonb_build_object(k, v);
        end if;
      end if;
    end loop;
  end if;

  if a.id is null then
    if (select count(*) from public.gg_rang r where r.neu > now() - interval '1 hour') >= 300 then
      return jsonb_build_object('ok', false, 'why', 'Gerade melden sich sehr viele an. Versuch es später noch einmal.');
    end if;
    insert into public.gg_rang (geheim, name, wert, runden, woche, zeiten, stadt, lvl)
    values (h, n, p_wert, p_runden, mo, z, least(5, greatest(0, coalesce(p_stadt, 0))), least(999, greatest(1, coalesce(p_lvl, 1))));
    return jsonb_build_object('ok', true);
  end if;

  sek := extract(epoch from now() - a.gemeldet);
  if sek < 20 then -- zu dicht hintereinander: nur der Name zählt
    update public.gg_rang r set name = n where r.id = a.id and r.name <> n;
    return jsonb_build_object('ok', true);
  end if;
  -- Wochenwertung: höchstens 25 Spiele je Sekunde seit der letzten Meldung, höchstens seit Montag
  sek  := least(sek, extract(epoch from now() - (mo::timestamp at time zone 'Europe/Berlin')));
  plus := greatest(0, least(p_runden - a.runden, floor(sek * 25)::bigint));
  update public.gg_rang r set
    name = n, wert = greatest(r.wert, p_wert), runden = p_runden, zeiten = z,
    woche = mo, woche_n = case when r.woche = mo then r.woche_n else 0 end + plus,
    stadt = least(5, greatest(0, coalesce(p_stadt, 0))), lvl = least(999, greatest(1, coalesce(p_lvl, 1))),
    gemeldet = now()
  where r.id = a.id;
  return jsonb_build_object('ok', true);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'why', 'Der Name ist schon vergeben.');
end $$;

-- ---------------------------------------------------------------------
-- Liste lesen: 'wert' (größtes Imperium), 'woche' (Spiele seit Montag),
-- 'zeit' (schnellste Vollendung einer Stadt). Dazu der eigene Platz.
-- ---------------------------------------------------------------------
create or replace function public.gg_liste(p_art text, p_stadt int default 0, p_geheim text default null)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  h  text := case when p_geheim ~ '^[0-9a-f]{48}$' then encode(sha256(convert_to(p_geheim, 'UTF8')), 'hex') end;
  mo date := date_trunc('week', now() at time zone 'Europe/Berlin')::date;
  c  text := least(5, greatest(0, coalesce(p_stadt, 0)))::text;
  l  jsonb;
  i  jsonb;
begin
  if p_art is null or p_art not in ('wert', 'woche', 'zeit') then
    return jsonb_build_object('ok', false, 'why', 'Diese Liste gibt es nicht.');
  end if;
  with q as (
    select r.name, r.geheim, r.neu, case p_art
        when 'wert'  then r.wert
        when 'woche' then case when r.woche = mo and r.woche_n > 0 then r.woche_n::double precision end
        else (r.zeiten ->> c)::double precision end as v
    from public.gg_rang r
  ), o as (
    select q.name, q.v, q.geheim is not distinct from h as ich,
           row_number() over (order by case when p_art = 'zeit' then q.v else -q.v end, q.neu) as p
    from q where q.v is not null
  )
  select coalesce(jsonb_agg(jsonb_build_object('p', o.p, 'n', o.name, 'v', o.v, 'ich', o.ich) order by o.p) filter (where o.p <= 50), '[]'::jsonb),
         (jsonb_agg(jsonb_build_object('p', o.p, 'n', o.name, 'v', o.v)) filter (where o.ich)) -> 0
    into l, i from o;
  return jsonb_build_object('ok', true, 'l', l, 'ich', i);
end $$;

-- ---------------------------------------------------------------------
-- Eigenen Eintrag löschen
-- ---------------------------------------------------------------------
create or replace function public.gg_loeschen(p_geheim text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if p_geheim ~ '^[0-9a-f]{48}$' then
    delete from public.gg_rang r where r.geheim = encode(sha256(convert_to(p_geheim, 'UTF8')), 'hex');
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.gg_melden(text, text, double precision, bigint, jsonb, int, int) from public;
revoke all on function public.gg_liste(text, int, text) from public;
revoke all on function public.gg_loeschen(text) from public;
grant execute on function public.gg_melden(text, text, double precision, bigint, jsonb, int, int) to anon, authenticated;
grant execute on function public.gg_liste(text, int, text) to anon, authenticated;
grant execute on function public.gg_loeschen(text) to anon, authenticated;

-- Schnittstelle neu einlesen, damit die Funktionen sofort erreichbar sind
notify pgrst, 'reload schema';
