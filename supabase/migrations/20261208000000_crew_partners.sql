-- Crew → Find partners (7 Dec 2026). Run on dynomark-crew with the owner's OK; store builds show it with VITE_PARTNERS=true.
-- Decisions: opt-in and 18+ only; no free text between climbers (fixed intro lines and fixed invite replies);
-- pronouns are the only personal field; positions are rounded to about 10 km; never an address.
-- Everything here is deleted with the Crew account (on delete cascade from profiles).

-- ---------------------------------------------------------------------------
-- Partner profiles. `data` is the profile as the app edits it; `show` (inside data) says who sees each section.
-- Nobody reads this table directly except its owner: other climbers go through partner_visible().
-- ---------------------------------------------------------------------------
create table if not exists public.partner_profiles (
  id uuid primary key references public.profiles (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) <= 12000),
  listed boolean not null default false,
  adult boolean not null default false,
  near_lat numeric(4, 1) check (near_lat between -90 and 90),
  near_lng numeric(5, 1) check (near_lng between -180 and 180),
  primary_gym text check (char_length(primary_gym) <= 80),
  active_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Listing needs the 18+ confirmation.
  check (not listed or adult),
  -- Text other climbers can read: short, and no links or email addresses (the app checks more).
  check (char_length(coalesce(data #>> '{about,bio}', '')) <= 280),
  check (char_length(coalesce(data #>> '{about,city}', '')) <= 40),
  check (char_length(coalesce(data #>> '{about,area}', '')) <= 40),
  check (char_length(coalesce(data #>> '{about,pronouns}', '')) <= 20),
  check (char_length(coalesce(data #>> '{goals,text}', '')) <= 160),
  check (coalesce(data #>> '{about,bio}', '') || ' ' || coalesce(data #>> '{goals,text}', '') !~* '(https?://|www\.|[[:alnum:]._%+-]+@[[:alnum:].-]+\.[a-z]{2,})')
);
create index if not exists partner_profiles_listed on public.partner_profiles (near_lat, near_lng) where listed;
alter table public.partner_profiles enable row level security;
drop policy if exists partner_profiles_own on public.partner_profiles;
create policy partner_profiles_own on public.partner_profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
grant select, insert, update, delete on public.partner_profiles to authenticated;

-- A request can carry one of the app's fixed intro lines (0–5). No free text.
alter table public.friendships add column if not exists intro smallint check (intro between 0 and 5);

-- ---------------------------------------------------------------------------
-- What one climber may see of another's profile: sections shown to 'everyone', plus 'crew' sections for friends.
-- Hard requirements and belay qualifications always travel, because Find has to check them.
-- ---------------------------------------------------------------------------
create or replace function public.partner_visible(d jsonb, friend boolean) returns jsonb
language plpgsql immutable as $$
declare
  shown jsonb := coalesce(d -> 'show', '{}'::jsonb);
  res jsonb := jsonb_build_object('listed', d -> 'listed', 'disciplines', d -> 'disciplines', 'where', d -> 'where',
    'needs', d -> 'needs', 'belay', d -> 'belay', 'show', shown,
    'availability', jsonb_build_object('days', '[]'::jsonb, 'times', '[]'::jsonb, 'status', d #> '{availability,status}'),
    'about', jsonb_build_object('bio', '', 'city', '', 'area', '', 'languages', '[]'::jsonb, 'pronouns', ''));
  ok boolean;
  sec text;
  keys text[];
  k text;
begin
  foreach sec in array array['about', 'grades', 'experience', 'belay', 'gyms', 'availability', 'goals', 'style', 'log'] loop
    ok := coalesce(shown ->> sec, 'everyone') = 'everyone' or (friend and shown ->> sec = 'crew');
    if not ok then continue; end if;
    keys := case sec when 'grades' then array['route', 'boulder'] when 'experience' then array['experience', 'openness']
                     when 'gyms' then array['gyms', 'near'] else array[sec] end;
    foreach k in array keys loop
      if d ? k then res := res || jsonb_build_object(k, d -> k); end if;
    end loop;
  end loop;
  return res;
end $$;

create or replace function public.partner_km(alat numeric, alng numeric, blat numeric, blng numeric) returns integer
language sql immutable as $$
  select case when alat is null or blat is null then null else greatest(1, round(6371 * 2 * asin(least(1, sqrt(
    sin(radians(blat - alat) / 2) ^ 2 + cos(radians(alat)) * cos(radians(blat)) * sin(radians(blng - alng) / 2) ^ 2)))))::int end;
$$;

-- The relation between the signed-in climber and someone else.
create or replace function public.partner_relation(other uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case when f.status = 'accepted' then 'friend' when f.requester = auth.uid() then 'outgoing' else 'incoming' end
      from public.friendships f
     where (f.requester = auth.uid() and f.addressee = other) or (f.requester = other and f.addressee = auth.uid())
     limit 1), 'none');
$$;

-- ---------------------------------------------------------------------------
-- Find: listed adults near me, closest first, 20 per page (21 rows = there's more). Only listed adults can search.
-- ---------------------------------------------------------------------------
create or replace function public.find_partners(lat numeric default null, lng numeric default null, max_km integer default 160, page integer default 0)
returns table (id uuid, username text, first_name text, data jsonb, km integer, relation text, active_days integer, intro smallint)
language plpgsql stable security definer set search_path = public as $$
declare me public.partner_profiles;
begin
  select * into me from public.partner_profiles p where p.id = auth.uid();
  if me.id is null or not me.adult or not me.listed then return; end if;
  lat := round(coalesce(lat, me.near_lat), 1); lng := round(coalesce(lng, me.near_lng), 1);
  return query
    select p.id, pr.username::text, pr.first_name, public.partner_visible(p.data, public.partner_relation(p.id) = 'friend'),
           public.partner_km(lat, lng, p.near_lat, p.near_lng), public.partner_relation(p.id),
           (extract(epoch from now() - p.active_at) / 86400)::int, null::smallint
      from public.partner_profiles p join public.profiles pr on pr.id = p.id
     where p.listed and p.adult and p.id <> auth.uid()
       and not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = p.id) or (b.blocker = p.id and b.blocked = auth.uid()))
       and (lat is null or p.near_lat is null or public.partner_km(lat, lng, p.near_lat, p.near_lng) <= least(greatest(max_km, 5), 400))
     order by public.partner_km(lat, lng, p.near_lat, p.near_lng) nulls last, p.active_at desc
     limit 21 offset greatest(page, 0) * 20;
end $$;

create or replace function public.partner_touch() returns void
language sql security definer set search_path = public as $$
  update public.partner_profiles set active_at = now() where id = auth.uid();
$$;

-- One profile, as the signed-in climber may see it. Friends can always see each other's profile (as far as shown);
-- others only while it is listed. Never across a block.
create or replace function public.partner_view(target uuid)
returns table (id uuid, username text, first_name text, data jsonb, km integer, relation text, active_days integer, intro smallint)
language sql stable security definer set search_path = public as $$
  select p.id, pr.username::text, pr.first_name, public.partner_visible(p.data, public.partner_relation(p.id) = 'friend'),
         public.partner_km(m.near_lat, m.near_lng, p.near_lat, p.near_lng), public.partner_relation(p.id),
         (extract(epoch from now() - p.active_at) / 86400)::int,
         (select f.intro from public.friendships f where f.requester = p.id and f.addressee = auth.uid() and f.status = 'pending')
    from public.partner_profiles p join public.profiles pr on pr.id = p.id
    left join public.partner_profiles m on m.id = auth.uid()
   where p.id = target and p.id <> auth.uid()
     and (public.partner_relation(p.id) = 'friend' or (p.listed and p.adult and m.adult))
     and not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = p.id) or (b.blocker = p.id and b.blocked = auth.uid()));
$$;

-- Connection request from Find: both must be listed adults, no block, no existing request, at most 20 a day.
create or replace function public.partner_request(target uuid, intro smallint default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if target = auth.uid() then raise exception 'That''s you.'; end if;
  if not exists (select 1 from public.partner_profiles where id = auth.uid() and listed and adult) then raise exception 'Turn on your partner profile first.'; end if;
  if not exists (select 1 from public.partner_profiles where id = target and listed and adult) then raise exception 'This climber isn''t listed any more.'; end if;
  if exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = target) or (b.blocker = target and b.blocked = auth.uid())) then raise exception 'Not available.'; end if;
  if (select count(*) from public.friendships f where f.requester = auth.uid() and f.status = 'pending' and f.created_at > now() - interval '1 day') >= 20 then
    raise exception 'That''s a lot of requests today. Try again tomorrow.';
  end if;
  insert into public.friendships (requester, addressee, intro) values (auth.uid(), target, intro) on conflict do nothing;
end $$;

-- Requests sent to me, with the sender's profile as I may see it.
create or replace function public.partner_requests()
returns table (id uuid, username text, first_name text, data jsonb, km integer, relation text, active_days integer, intro smallint)
language sql stable security definer set search_path = public as $$
  select f.requester, pr.username::text, pr.first_name, coalesce(public.partner_visible(p.data, false), '{}'::jsonb),
         public.partner_km(m.near_lat, m.near_lng, p.near_lat, p.near_lng), 'incoming',
         (extract(epoch from now() - coalesce(p.active_at, f.created_at)) / 86400)::int, f.intro
    from public.friendships f join public.profiles pr on pr.id = f.requester
    left join public.partner_profiles p on p.id = f.requester
    left join public.partner_profiles m on m.id = auth.uid()
   where f.addressee = auth.uid() and f.status = 'pending'
   order by f.created_at desc;
$$;

-- ---------------------------------------------------------------------------
-- Invitations to climb, between friends. The only "messages" are fixed reply codes (0–5).
-- ---------------------------------------------------------------------------
create table if not exists public.partner_invites (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  gym_id text not null check (char_length(gym_id) between 1 and 80),
  gym_name text not null check (char_length(btrim(gym_name)) between 2 and 80 and gym_name !~ '[[:cntrl:]]'),
  at timestamptz not null,
  duration_min integer not null check (duration_min between 30 and 480),
  discipline text not null check (discipline in ('in-boulder', 'in-sport', 'in-toprope', 'in-lead', 'out-boulder', 'out-sport', 'trad', 'multipitch', 'speed', 'comp', 'crack', 'alpine', 'ice')),
  note smallint check (note between 0 and 5),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  replies jsonb not null default '[]'::jsonb check (jsonb_array_length(replies) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_id <> to_id)
);
create index if not exists partner_invites_from on public.partner_invites (from_id, at);
create index if not exists partner_invites_to on public.partner_invites (to_id, at);
alter table public.partner_invites enable row level security;
drop policy if exists partner_invites_read on public.partner_invites;
create policy partner_invites_read on public.partner_invites for select to authenticated using (auth.uid() in (from_id, to_id));
grant select on public.partner_invites to authenticated; -- changes only through the functions below

create or replace function public.invite_create(target uuid, gym_id text, gym_name text, at timestamptz, duration_min integer, discipline text, note smallint default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if not public.are_friends(auth.uid(), target) then raise exception 'You can invite people in your crew.'; end if;
  if at < now() - interval '1 hour' or at > now() + interval '60 days' then raise exception 'Pick a time in the next 60 days.'; end if;
  if (select count(*) from public.partner_invites i where i.from_id = auth.uid() and i.status = 'pending' and i.at > now()) >= 15 then
    raise exception 'You have a lot of open invites. Wait for some answers first.';
  end if;
  insert into public.partner_invites (from_id, to_id, gym_id, gym_name, at, duration_min, discipline, note)
  values (auth.uid(), target, gym_id, btrim(gym_name), at, duration_min, discipline, note) returning id into new_id;
  return new_id;
end $$;

-- The invitee accepts or declines; either side can cancel.
create or replace function public.invite_answer(invite uuid, answer text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.partner_invites i set status = answer, updated_at = now()
   where i.id = invite
     and ((answer in ('accepted', 'declined') and i.to_id = auth.uid() and i.status = 'pending')
       or (answer = 'cancelled' and auth.uid() in (i.from_id, i.to_id) and i.status in ('pending', 'accepted')));
  if not found then raise exception 'That invite can''t be changed now.'; end if;
end $$;

create or replace function public.invite_reply(invite uuid, code smallint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if code < 0 or code > 5 then raise exception 'Unknown reply.'; end if;
  update public.partner_invites i
     set replies = (case when jsonb_array_length(i.replies) >= 30 then i.replies - 0 else i.replies end)
                   || jsonb_build_array(jsonb_build_object('by', auth.uid(), 'code', code, 'at', now())),
         updated_at = now()
   where i.id = invite and auth.uid() in (i.from_id, i.to_id) and i.status <> 'cancelled'
     and not public.is_blocked_between(i.from_id, i.to_id);
  if not found then raise exception 'That invite can''t take replies now.'; end if;
end $$;

create or replace function public.my_invites()
returns table (id uuid, from_profile jsonb, to_profile jsonb, gym_id text, gym_name text, at timestamptz, duration_min integer, discipline text, note smallint, status text, replies jsonb, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select i.id, jsonb_build_object('id', a.id, 'username', a.username, 'first_name', a.first_name), jsonb_build_object('id', b.id, 'username', b.username, 'first_name', b.first_name),
         i.gym_id, i.gym_name, i.at, i.duration_min, i.discipline, i.note, i.status, i.replies, i.created_at
    from public.partner_invites i join public.profiles a on a.id = i.from_id join public.profiles b on b.id = i.to_id
   where auth.uid() in (i.from_id, i.to_id) and i.at > now() - interval '90 days'
     and not public.is_blocked_between(i.from_id, i.to_id)
   order by i.at;
$$;

-- Blocking someone also ends invites between the two.
create or replace function public.on_block_invites() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.partner_invites where (from_id = new.blocker and to_id = new.blocked) or (from_id = new.blocked and to_id = new.blocker);
  return new;
end $$;
drop trigger if exists blocks_end_invites on public.blocks;
create trigger blocks_end_invites after insert on public.blocks for each row execute function public.on_block_invites();

-- Who may run what.
revoke all on function public.partner_visible(jsonb, boolean) from public, anon;
revoke all on function public.partner_km(numeric, numeric, numeric, numeric) from public, anon;
revoke all on function public.partner_relation(uuid) from public, anon;
revoke all on function public.find_partners(numeric, numeric, integer, integer) from public, anon;
revoke all on function public.partner_touch() from public, anon;
revoke all on function public.partner_view(uuid) from public, anon;
revoke all on function public.partner_request(uuid, smallint) from public, anon;
revoke all on function public.partner_requests() from public, anon;
revoke all on function public.invite_create(uuid, text, text, timestamptz, integer, text, smallint) from public, anon;
revoke all on function public.invite_answer(uuid, text) from public, anon;
revoke all on function public.invite_reply(uuid, smallint) from public, anon;
revoke all on function public.my_invites() from public, anon;
grant execute on function public.partner_visible(jsonb, boolean), public.partner_km(numeric, numeric, numeric, numeric), public.partner_relation(uuid),
  public.find_partners(numeric, numeric, integer, integer), public.partner_touch(), public.partner_view(uuid), public.partner_request(uuid, smallint), public.partner_requests(),
  public.invite_create(uuid, text, text, timestamptz, integer, text, smallint), public.invite_answer(uuid, text), public.invite_reply(uuid, smallint), public.my_invites() to authenticated;
