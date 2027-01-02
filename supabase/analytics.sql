-- Visits, share links and the private dashboard. Run after the sign-up table exists.
-- The public key can call page_visit and join_waitlist and can read nothing.
-- Only people listed in private.admins can read, after signing in.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
-- A new random salt each day, deleted after two, so a visitor can't be followed from day to day.
create table private.salts (
  day date primary key,
  salt text not null default gen_random_uuid()::text || gen_random_uuid()::text
);
revoke all on private.admins, private.salts from public, anon, authenticated;
alter table private.admins enable row level security;
alter table private.salts enable row level security;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where user_id = (select auth.uid()))
$$;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

create table public.links (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,59}$'),
  channel text not null check (length(channel) between 1 and 40),
  label text not null check (length(label) between 1 and 80),
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create table public.visits (
  id uuid primary key,
  started_at timestamptz not null default now(),
  channel text not null,
  link text references public.links (slug) on update cascade,
  referrer text,
  campaign text,
  visitor text,
  device text not null,
  country text,
  seconds integer not null default 0,
  scrolled smallint not null default 0,
  typed_email boolean not null default false,
  opened_request boolean not null default false,
  signed_up boolean not null default false
);
create index visits_started_at on public.visits (started_at);
create index visits_link on public.visits (link);

alter table public.signups add column channel text, add column link text references public.links (slug) on update cascade;
create index signups_link on public.signups (link);

-- Every market a person asks for. The sign-up row keeps only the first one.
create table public.market_requests (
  id bigint generated always as identity primary key,
  email text not null references public.signups (email) on update cascade on delete cascade,
  market text not null,
  created_at timestamptz not null default now()
);
create unique index market_requests_once on public.market_requests (email, lower(market));
insert into public.market_requests (email, market, created_at)
  select email, market, created_at from public.signups where market is not null;

alter table public.links enable row level security;
alter table public.visits enable row level security;
alter table public.market_requests enable row level security;
revoke all on public.links, public.visits, public.market_requests, public.signups from anon, authenticated;
grant select on public.links, public.visits, public.market_requests, public.signups to authenticated;
grant insert (slug, channel, label), update (label, archived_at) on public.links to authenticated;
create policy "admins read" on public.links for select to authenticated using ((select private.is_admin()));
create policy "admins add" on public.links for insert to authenticated with check ((select private.is_admin()));
create policy "admins edit" on public.links for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins read" on public.visits for select to authenticated using ((select private.is_admin()));
create policy "admins read" on public.market_requests for select to authenticated using ((select private.is_admin()));
create policy "admins read" on public.signups for select to authenticated using ((select private.is_admin()));

-- Turns a utm_source or a referring site into a name people recognise.
create function private.channel_for(p_from text) returns text
language sql immutable set search_path = '' as $$
  select case
    when h is null or h = '' or h in ('zerstar.github.io', 'dyek.dpdns.org') then 'Direct or unknown'
    when h ~ 'linkedin|^lnkd\.in$|^li$' then 'LinkedIn'
    when h ~ 'instagram|^ig$' then 'Instagram'
    when h ~ 'whatsapp|^wa\.me$|^wa$' then 'WhatsApp'
    when h ~ 'facebook|^fb$|^fb\.(com|me)$' then 'Facebook'
    when h ~ '^(x|twitter|t\.co)$|(^|\.)(x|twitter)\.com$|twitter\.android' then 'X'
    when h ~ 'youtube|^youtu\.be$' then 'YouTube'
    when h ~ 'reddit' then 'Reddit'
    when h ~ 'substack' then 'Substack'
    when h ~ '^(e-?mail|newsletter)$|^mail\.|^outlook\.|android\.gm$' then 'Email'
    when h ~ '(^|\.)google\.|^com\.google\.' then 'Google'
    when h ~ '(^|\.)(bing|duckduckgo|ecosia|search\.brave|search\.yahoo)\.' then 'Other search'
    when h ~ 'chatgpt|openai|claude\.ai|perplexity|gemini' then 'AI assistants'
    else h end
  from (select regexp_replace(lower(trim(p_from)), '^www\.', '') as h) s
$$;
revoke all on function private.channel_for(text) from public, anon, authenticated;

-- The page calls this when it opens and again as the visit goes on. No email or free text goes in.
create function public.page_visit(
  p_id uuid, p_ref text, p_source text, p_campaign text, p_referrer text,
  p_seconds integer, p_scrolled integer, p_typed boolean, p_request boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare
  h json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  ua text := coalesce(h ->> 'user-agent', '');
  today date := (now() at time zone 'Asia/Kolkata')::date;
  who text;
  l public.links;
begin
  if p_id is null or ua ~* 'bot\M|crawl|spider|slurp|headless|lighthouse|externalhit|preview' then return; end if;

  update public.visits set
    -- Never more than the clock allows, nor more than an hour.
    seconds = greatest(seconds, least(coalesce(p_seconds, 0), 3600, extract(epoch from now() - started_at)::int + 10)),
    scrolled = greatest(scrolled, least(greatest(coalesce(p_scrolled, 0), 0), 100)),
    typed_email = typed_email or coalesce(p_typed, false),
    opened_request = opened_request or coalesce(p_request, false)
  where id = p_id and started_at > now() - interval '12 hours';
  if found then return; end if;

  insert into private.salts (day) values (today) on conflict do nothing;
  if found then delete from private.salts where day < today - 1; end if;
  select left(encode(sha256(convert_to(s.salt || coalesce(h ->> 'cf-connecting-ip', h ->> 'x-forwarded-for', '') || ua, 'UTF8')), 'hex'), 16)
    into who from private.salts s where s.day = today;

  -- Anyone can call this, so cap what one visitor, and everyone together, can add in a day.
  if (select count(*) from public.visits where visitor = who and started_at > now() - interval '1 day') >= 200
    or (select count(*) from public.visits where started_at > now() - interval '1 day') >= 20000 then return; end if;

  select * into l from public.links where slug = lower(p_ref);
  insert into public.visits (id, channel, link, referrer, campaign, visitor, device, country)
  values (
    p_id,
    coalesce(l.channel, left(private.channel_for(coalesce(nullif(trim(p_source), ''), p_referrer)), 60)),
    l.slug,
    nullif(left(lower(p_referrer), 100), ''),
    nullif(left(p_campaign, 80), ''),
    who,
    case when ua ~* 'ipad|tablet' or (ua ~* 'android' and ua !~* 'mobile') then 'Tablet'
         when ua ~* 'mobi|iphone|android' then 'Phone' else 'Computer' end,
    nullif(upper(left(h ->> 'cf-ipcountry', 2)), 'XX')
  ) on conflict (id) do nothing;
end $$;
revoke all on function public.page_visit(uuid, text, text, text, text, integer, integer, boolean, boolean) from public;
grant execute on function public.page_visit(uuid, text, text, text, text, integer, integer, boolean, boolean) to anon, authenticated;

-- Joining twice keeps the first sign-up and its source, and adds any new market to the requests.
create function public.join_waitlist(p_email text, p_market text, p_visit uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(trim(p_email));
  m text := nullif(left(regexp_replace(trim(p_market), '\s+', ' ', 'g'), 100), '');
  v public.visits;
  is_new boolean;
begin
  if e is null or length(e) > 254 or e !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then
    raise exception 'Bad email' using errcode = '22023';
  end if;
  select * into v from public.visits where id = p_visit;
  insert into public.signups as s (email, market, channel, link) values (e, m, v.channel, v.link)
  on conflict (email) do update set market = coalesce(s.market, excluded.market)
  returning xmax = 0 into is_new;
  if is_new then update public.visits set signed_up = true where id = p_visit; end if;
  if m is not null and (select count(*) from public.market_requests where email = e) < 20 then
    insert into public.market_requests (email, market) values (e, m) on conflict do nothing;
  end if;
end $$;
revoke all on function public.join_waitlist(text, text, uuid) from public;
grant execute on function public.join_waitlist(text, text, uuid) to anon, authenticated;

-- Pages opened before this change still send two values.
create or replace function public.join_waitlist(p_email text, p_market text default null)
returns void language sql security definer set search_path = '' as $$
  select public.join_waitlist(p_email, p_market, null::uuid)
$$;

-- Everything the dashboard shows for one period. It runs as the signed-in person, so the policies above decide.
create function public.dashboard(p_from timestamptz, p_to timestamptz, p_tz text)
returns json language plpgsql stable security invoker set search_path = '' as $$
declare
  since timestamptz := coalesce(p_from, least(
    (select min(started_at) from public.visits), (select min(created_at) from public.signups), now()));
  before timestamptz := since - (p_to - since);
  unit text := case when p_to - since <= interval '26 hours' then 'hour' when p_to - since > interval '200 days' then 'week' else 'day' end;
begin
  if not (select private.is_admin()) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return json_build_object(
    'since', since,
    'unit', unit,
    'tracking_since', (select min(started_at) from public.visits),
    'now', (select row_to_json(t) from (select
        count(*) visits, count(distinct visitor) visitors,
        round(percentile_cont(0.5) within group (order by seconds)) seconds,
        count(*) filter (where scrolled >= 50) scrolled,
        count(*) filter (where typed_email) typed,
        count(*) filter (where opened_request) opened_request,
        count(*) filter (where signed_up) signed_up,
        (select count(*) from public.signups where created_at >= since and created_at < p_to) signups
      from public.visits where started_at >= since and started_at < p_to) t),
    'before', case when p_from is not null then (select row_to_json(t) from (select
        count(*) visits, count(distinct visitor) visitors,
        round(percentile_cont(0.5) within group (order by seconds)) seconds,
        count(*) filter (where signed_up) signed_up,
        (select count(*) from public.signups where created_at >= before and created_at < since) signups
      from public.visits where started_at >= before and started_at < since) t) end,
    'series', (select coalesce(json_agg(row_to_json(t) order by t.at), '[]') from (
      select to_char(b, 'YYYY-MM-DD"T"HH24:MI') at,
        (select count(*) from public.visits where started_at >= greatest(b at time zone p_tz, since) and started_at < least((b + ('1 ' || unit)::interval) at time zone p_tz, p_to)) visits,
        (select count(*) from public.signups where created_at >= greatest(b at time zone p_tz, since) and created_at < least((b + ('1 ' || unit)::interval) at time zone p_tz, p_to)) signups
      from generate_series(date_trunc(unit, since at time zone p_tz), (p_to - interval '1 microsecond') at time zone p_tz, ('1 ' || unit)::interval) b) t),
    'channels', (select coalesce(json_agg(row_to_json(t) order by t.visits desc, t.signups desc, t.name), '[]') from (
      select name, coalesce(v.visits, 0) visits, v.seconds, coalesce(v.signed_up, 0) signed_up, coalesce(s.n, 0) signups
      from (select channel name, count(*) visits, round(percentile_cont(0.5) within group (order by seconds)) seconds, count(*) filter (where signed_up) signed_up
            from public.visits where started_at >= since and started_at < p_to group by 1) v
      full join (select coalesce(channel, 'Not tracked') name, count(*) n from public.signups where created_at >= since and created_at < p_to group by 1) s using (name)) t),
    'links', (select coalesce(json_agg(row_to_json(t) order by t.created_at desc), '[]') from (
      select l.slug, l.channel, l.label, l.created_at, l.archived_at,
        (select count(*) from public.visits v where v.link = l.slug and started_at >= since and started_at < p_to) visits,
        (select round(percentile_cont(0.5) within group (order by seconds)) from public.visits v where v.link = l.slug and started_at >= since and started_at < p_to) seconds,
        (select count(*) from public.signups s where s.link = l.slug and created_at >= since and created_at < p_to) signups
      from public.links l) t),
    'devices', (select coalesce(json_agg(row_to_json(t) order by t.visits desc), '[]') from (
      select device name, count(*) visits from public.visits where started_at >= since and started_at < p_to group by 1) t),
    'countries', (select coalesce(json_agg(row_to_json(t) order by t.visits desc), '[]') from (
      select country name, count(*) visits from public.visits where started_at >= since and started_at < p_to group by 1) t),
    'markets', (select coalesce(json_agg(row_to_json(t) order by t.people desc, t.latest desc), '[]') from (
      select min(market) name, count(*) people, max(created_at) latest
      from public.market_requests where created_at >= since and created_at < p_to group by lower(market)) t),
    'people', (select coalesce(json_agg(row_to_json(t) order by t.created_at desc), '[]') from (
      select s.email, s.created_at, s.channel, l.label link,
        (select coalesce(json_agg(r.market order by r.created_at), '[]') from public.market_requests r where r.email = s.email) markets
      from public.signups s left join public.links l on l.slug = s.link
      where s.created_at >= since and s.created_at < p_to order by s.created_at desc limit 5000) t)
  );
end $$;
revoke all on function public.dashboard(timestamptz, timestamptz, text) from public, anon;
grant execute on function public.dashboard(timestamptz, timestamptz, text) to authenticated;
