-- Crew 1.6: crew nearby. Phones send out a random code over Bluetooth, never a name or an account, and no location is
-- involved. The server says who a code belongs to, only to someone who has Nearby on right now, and never across a block.
-- "open" = also visible to climbers who aren't friends. Friends see each other either way; two climbers who aren't
-- friends only see each other while both chose it.
-- NOT RUN. Apps without this migration don't show Nearby.

create table if not exists public.nearby_codes (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  code text not null unique check (code ~ '^[0-9a-f]{16}$'),
  open boolean not null default false,
  expires_at timestamptz not null
);
alter table public.nearby_codes enable row level security;
-- No policies and no grants: only the functions below reach it.
revoke all on public.nearby_codes from anon, authenticated;

-- A new code every time, good for 10 minutes. The app asks again every 8.
create or replace function public.nearby_start(open_to_all boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare
  c text := substr(replace(gen_random_uuid()::text, '-', ''), 17, 16);
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  delete from public.nearby_codes where expires_at < now();
  insert into public.nearby_codes (user_id, code, open, expires_at)
    values (auth.uid(), c, coalesce(open_to_all, false), now() + interval '10 minutes')
  on conflict (user_id) do update set code = excluded.code, open = excluded.open, expires_at = excluded.expires_at;
  return c;
end $$;

create or replace function public.nearby_find(codes text[])
returns table (code text, id uuid, username text, first_name text, home_gym text)
language sql stable security definer set search_path = public, extensions as $$
  select n.code, p.id, p.username::text, p.first_name, p.home_gym
    from public.nearby_codes n
    join public.profiles p on p.id = n.user_id
    join public.nearby_codes me on me.user_id = auth.uid() and me.expires_at > now()
   where coalesce(array_length(codes, 1), 0) between 1 and 40
     and n.code = any (codes) and n.expires_at > now() and n.user_id <> auth.uid()
     and not public.is_blocked_between(auth.uid(), n.user_id)
     and ((n.open and me.open) or public.are_friends(auth.uid(), n.user_id));
$$;

create or replace function public.nearby_stop() returns void
language sql security definer set search_path = public as $$
  delete from public.nearby_codes where user_id = auth.uid();
$$;

revoke all on function public.nearby_start(boolean), public.nearby_find(text[]), public.nearby_stop() from public, anon, authenticated;
grant execute on function public.nearby_start(boolean), public.nearby_find(text[]), public.nearby_stop() to authenticated;

-- Remove: drop function public.nearby_start(boolean), public.nearby_find(text[]), public.nearby_stop(); drop table public.nearby_codes;
