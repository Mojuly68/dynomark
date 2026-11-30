-- Crew 1.4: "People you may know". Off for everyone until they switch it on in Sharing & privacy.
-- A climber is only ever suggested if they chose to be, and only to friends of their friends or to climbers
-- with the same home gym. Suggestions show the username, optional first name and home gym: the same fields
-- username search already shows. Nobody's posts or friend list are revealed, only how many friends are shared.
-- NOT RUN YET. Apps without this migration simply show no suggestions.

-- Separate table, so the setting itself is never readable by anyone else.
create table if not exists public.discoverable (
  id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.discoverable enable row level security;
drop policy if exists discoverable_own on public.discoverable;
create policy discoverable_own on public.discoverable for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke all on public.discoverable from anon, authenticated;
grant select, insert, delete on public.discoverable to authenticated;

create or replace function public.suggest_friends()
returns table (id uuid, username text, first_name text, home_gym text, mutual integer, same_gym boolean)
language sql stable security definer set search_path = public, extensions as $$
  with me as (select p.id, p.home_gym from public.profiles p where p.id = auth.uid()),
  mine as (
    select case when f.requester = auth.uid() then f.addressee else f.requester end as fid
      from public.friendships f
     where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee)
  ),
  fof as (
    select x.pid, count(distinct x.fid)::int as mutual
      from (
        select case when f.requester = m.fid then f.addressee else f.requester end as pid, m.fid
          from mine m join public.friendships f on f.status = 'accepted' and m.fid in (f.requester, f.addressee)
      ) x
     group by x.pid
  )
  select p.id, p.username::text, p.first_name, p.home_gym,
         coalesce(fof.mutual, 0),
         coalesce(p.home_gym is not null and p.home_gym = (select me.home_gym from me), false)
    from public.profiles p
    join public.discoverable d on d.id = p.id
    left join fof on fof.pid = p.id
   where auth.uid() is not null
     and exists (select 1 from me)
     and p.id <> auth.uid()
     -- Two-way: you see suggestions only while you can be suggested yourself.
     and exists (select 1 from public.discoverable d2 where d2.id = auth.uid())
     and (fof.mutual > 0 or (p.home_gym is not null and p.home_gym = (select me.home_gym from me)))
     and not exists (select 1 from public.friendships f
                      where (f.requester = auth.uid() and f.addressee = p.id) or (f.addressee = auth.uid() and f.requester = p.id))
     and not exists (select 1 from public.blocks b
                      where (b.blocker = auth.uid() and b.blocked = p.id) or (b.blocked = auth.uid() and b.blocker = p.id))
   order by coalesce(fof.mutual, 0) desc, p.created_at desc
   limit 12;
$$;
revoke all on function public.suggest_friends() from public, anon;
grant execute on function public.suggest_friends() to authenticated;
