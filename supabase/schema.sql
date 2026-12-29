-- Run once in the Supabase SQL editor.
create table if not exists public.signups (
  email text primary key,
  market text,
  created_at timestamptz not null default now()
);

-- Nobody can read or change the list with the public key. The page can only call the function below.
alter table public.signups enable row level security;
revoke all on public.signups from anon, authenticated;

-- Joining twice keeps the first sign-up, and the first market picked is kept too.
create or replace function public.join_waitlist(p_email text, p_market text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(trim(p_email));
  m text := nullif(left(trim(p_market), 100), '');
begin
  if e is null or length(e) > 254 or e !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then
    raise exception 'Bad email' using errcode = '22023';
  end if;
  insert into public.signups as s (email, market) values (e, m)
  on conflict (email) do update set market = coalesce(s.market, excluded.market);
end $$;

revoke all on function public.join_waitlist(text, text) from public;
grant execute on function public.join_waitlist(text, text) to anon;
