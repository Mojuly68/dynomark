-- Crew 1.7: climbing plans ("at this gym at this time") and team challenges (wall height climbed together).
-- Friends only, no comments, no free text in challenges, no ranking: a challenge shows the team total and your own part.
-- NOT RUN. Apps without this migration hide both.

-- ---------------------------------------------------------------------------
-- Plans: seen by accepted friends until 6 hours after the time. Old ones are deleted every day.
-- ---------------------------------------------------------------------------
create table if not exists public.crew_plans (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  gym text not null check (char_length(btrim(gym)) between 2 and 80 and gym !~ '[[:cntrl:]]'),
  at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists crew_plans_author on public.crew_plans (author);
create index if not exists crew_plans_at on public.crew_plans (at);
alter table public.crew_plans enable row level security;

create table if not exists public.crew_plan_joins (
  plan uuid not null references public.crew_plans (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (plan, user_id)
);
create index if not exists crew_plan_joins_user on public.crew_plan_joins (user_id);
alter table public.crew_plan_joins enable row level security;

-- Only ever answers for the signed-in climber.
create or replace function public.can_see_plan(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.crew_plans c where c.id = p and c.at > now() - interval '6 hours'
    and (c.author = auth.uid() or public.are_friends(auth.uid(), c.author)));
$$;
revoke all on function public.can_see_plan(uuid) from public, anon;
grant execute on function public.can_see_plan(uuid) to authenticated;

create policy crew_plans_read on public.crew_plans for select to authenticated
  using (at > now() - interval '6 hours' and (author = auth.uid() or public.are_friends(auth.uid(), author)));
create policy crew_plans_add on public.crew_plans for insert to authenticated
  with check (author = auth.uid() and at between now() - interval '1 hour' and now() + interval '14 days');
create policy crew_plans_remove on public.crew_plans for delete to authenticated using (author = auth.uid());

-- Who is coming: yourself, the person whose plan it is, and friends of the one who joined.
create policy crew_plan_joins_read on public.crew_plan_joins for select to authenticated
  using (user_id = auth.uid() or (public.can_see_plan(plan) and public.are_friends(auth.uid(), user_id)));
create policy crew_plan_joins_add on public.crew_plan_joins for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_plan(plan));
create policy crew_plan_joins_remove on public.crew_plan_joins for delete to authenticated using (user_id = auth.uid());

-- At most 5 open plans each.
create or replace function public.crew_plan_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.crew_plans where author = new.author and at > now() - interval '6 hours') >= 5 then
    raise exception 'too many plans';
  end if;
  return new;
end $$;
revoke all on function public.crew_plan_limit() from public, anon, authenticated;
drop trigger if exists crew_plan_limit on public.crew_plans;
create trigger crew_plan_limit before insert on public.crew_plans for each row execute function public.crew_plan_limit();

revoke all on public.crew_plans, public.crew_plan_joins from anon, authenticated;
grant select, delete on public.crew_plans, public.crew_plan_joins to authenticated;
grant insert (gym, at) on public.crew_plans to authenticated;
grant insert (plan) on public.crew_plan_joins to authenticated;

-- ---------------------------------------------------------------------------
-- Challenges. The app works out each climber's metres from their own log; only that total is sent.
-- ---------------------------------------------------------------------------
create table if not exists public.crew_challenges (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('eiffel', 'burj', 'elcap', 'everest')),
  starts timestamptz not null default now(),
  ends timestamptz not null,
  check (ends > starts and ends <= starts + interval '62 days')
);
create index if not exists crew_challenges_owner on public.crew_challenges (owner);
alter table public.crew_challenges enable row level security;

create table if not exists public.crew_challenge_members (
  challenge uuid not null references public.crew_challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  metres integer not null default 0 check (metres between 0 and 20000),
  updated_at timestamptz not null default now(),
  primary key (challenge, user_id)
);
create index if not exists crew_challenge_members_user on public.crew_challenge_members (user_id);
alter table public.crew_challenge_members enable row level security;

-- No direct access at all: everything goes through the functions below, so nobody can read another climber's number.
revoke all on public.crew_challenges, public.crew_challenge_members from anon, authenticated;

-- Open challenges you are in, or that a friend started. `friends` = members you are friends with (never the others).
create or replace function public.my_challenges()
returns table (id uuid, owner uuid, kind text, starts timestamptz, ends timestamptz, joined boolean, mine integer, total bigint, members bigint, friends uuid[])
language sql stable security definer set search_path = public as $$
  select c.id, c.owner, c.kind, c.starts, c.ends,
         bool_or(m.user_id = auth.uid()) as joined,
         coalesce(max(m.metres) filter (where m.user_id = auth.uid()), 0)::integer as mine,
         coalesce(sum(m.metres), 0)::bigint as total,
         count(m.user_id)::bigint as members,
         coalesce(array_agg(m.user_id) filter (where public.are_friends(auth.uid(), m.user_id)), '{}') as friends
    from public.crew_challenges c
    join public.crew_challenge_members m on m.challenge = c.id
   where auth.uid() is not null and c.ends > now() - interval '7 days'
     and not public.is_blocked_between(auth.uid(), c.owner)
     and (c.owner = auth.uid() or public.are_friends(auth.uid(), c.owner)
          or exists (select 1 from public.crew_challenge_members x where x.challenge = c.id and x.user_id = auth.uid()))
   group by c.id
   order by c.ends;
$$;

create or replace function public.start_challenge(k text, days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if auth.uid() is null or not exists (select 1 from public.profiles p where p.id = auth.uid()) then raise exception 'not signed in'; end if;
  if days is null or days not between 3 and 62 then raise exception 'bad length'; end if;
  if (select count(*) from public.crew_challenges c where c.owner = auth.uid() and c.ends > now()) >= 2 then raise exception 'too many challenges'; end if;
  insert into public.crew_challenges (owner, kind, ends) values (auth.uid(), k, now() + make_interval(days => days)) returning id into new_id;
  insert into public.crew_challenge_members (challenge, user_id) values (new_id, auth.uid());
  return new_id;
end $$;

create or replace function public.join_challenge(c uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  select owner into o from public.crew_challenges where id = c and ends > now();
  if o is null or auth.uid() is null or not (o = auth.uid() or public.are_friends(auth.uid(), o)) then raise exception 'not found'; end if;
  if (select count(*) from public.crew_challenge_members where challenge = c) >= 50 then raise exception 'full'; end if;
  insert into public.crew_challenge_members (challenge, user_id) values (c, auth.uid()) on conflict do nothing;
end $$;

-- The owner leaving ends it for everyone.
create or replace function public.leave_challenge(c uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.crew_challenges where id = c and owner = auth.uid();
  delete from public.crew_challenge_members where challenge = c and user_id = auth.uid();
end $$;

create or replace function public.set_challenge_metres(c uuid, m integer) returns void
language sql security definer set search_path = public as $$
  update public.crew_challenge_members x set metres = greatest(0, least(20000, coalesce(m, 0))), updated_at = now()
    from public.crew_challenges g
   where x.challenge = c and x.user_id = auth.uid() and g.id = c and g.ends > now() - interval '2 days';
$$;

revoke all on function public.my_challenges(), public.start_challenge(text, integer), public.join_challenge(uuid), public.leave_challenge(uuid), public.set_challenge_metres(uuid, integer) from public, anon;
grant execute on function public.my_challenges(), public.start_challenge(text, integer), public.join_challenge(uuid), public.leave_challenge(uuid), public.set_challenge_metres(uuid, integer) to authenticated;

-- Blocking someone takes each of you out of the other's plans and challenges.
create or replace function public.on_block_plans() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.crew_plan_joins j using public.crew_plans p
   where p.id = j.plan and ((p.author = new.blocker and j.user_id = new.blocked) or (p.author = new.blocked and j.user_id = new.blocker));
  delete from public.crew_challenge_members m using public.crew_challenges c
   where c.id = m.challenge and ((c.owner = new.blocker and m.user_id = new.blocked) or (c.owner = new.blocked and m.user_id = new.blocker));
  return new;
end $$;
revoke all on function public.on_block_plans() from public, anon, authenticated;
drop trigger if exists blocks_end_plans on public.blocks;
create trigger blocks_end_plans after insert on public.blocks for each row execute function public.on_block_plans();

-- Nightly clean-up (pg_cron is already on).
select cron.schedule('crew-plans-cleanup', '23 9 * * *', $$
  delete from public.crew_plans where at < now() - interval '1 day';
  delete from public.crew_challenges where ends < now() - interval '30 days';
$$);

-- Remove: select cron.unschedule('crew-plans-cleanup'); drop trigger blocks_end_plans on public.blocks; drop table public.crew_plan_joins, public.crew_plans, public.crew_challenge_members, public.crew_challenges cascade;
