-- Find partners: gender and age-band matching, both ways (12 Dec 2026).
-- `data.me` ({gender, age}) and `data.want` ({genders, ages}) are private: partner_visible() never copies them.
-- Two climbers see each other only when each fits what the other asked for. An empty list means anyone.
-- A climber who hasn't said their gender or age doesn't match someone who asked for a specific one.

create or replace function public.partner_wants(seeker jsonb, other jsonb) returns boolean
language sql immutable as $$
  select (coalesce(seeker #> '{want,genders}', '[]'::jsonb) = '[]'::jsonb or coalesce((seeker #> '{want,genders}') ? (other #>> '{me,gender}'), false))
     and (coalesce(seeker #> '{want,ages}', '[]'::jsonb) = '[]'::jsonb or coalesce((seeker #> '{want,ages}') ? (other #>> '{me,age}'), false));
$$;

create or replace function public.partner_fits(a jsonb, b jsonb) returns boolean
language sql immutable as $$
  select public.partner_wants(a, b) and public.partner_wants(b, a);
$$;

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
       and (public.partner_relation(p.id) = 'friend' or public.partner_fits(me.data, p.data))
       and not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = p.id) or (b.blocker = p.id and b.blocked = auth.uid()))
       and (lat is null or p.near_lat is null or public.partner_km(lat, lng, p.near_lat, p.near_lng) <= least(greatest(max_km, 5), 400))
     order by public.partner_km(lat, lng, p.near_lat, p.near_lng) nulls last, p.active_at desc
     limit 21 offset greatest(page, 0) * 20;
end $$;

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
     and (public.partner_relation(p.id) in ('friend', 'incoming') or (p.listed and p.adult and m.adult and public.partner_fits(m.data, p.data)))
     and not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = p.id) or (b.blocker = p.id and b.blocked = auth.uid()));
$$;

create or replace function public.partner_request(target uuid, intro smallint default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if target = auth.uid() then raise exception 'That''s you.'; end if;
  if not exists (select 1 from public.partner_profiles where id = auth.uid() and listed and adult) then raise exception 'Turn on your partner profile first.'; end if;
  if not exists (select 1 from public.partner_profiles t join public.partner_profiles m on m.id = auth.uid()
                  where t.id = target and t.listed and t.adult and public.partner_fits(m.data, t.data)) then raise exception 'This climber isn''t listed any more.'; end if;
  if exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = target) or (b.blocker = target and b.blocked = auth.uid())) then raise exception 'Not available.'; end if;
  if (select count(*) from public.friendships f where f.requester = auth.uid() and f.status = 'pending' and f.created_at > now() - interval '1 day') >= 20 then
    raise exception 'That''s a lot of requests today. Try again tomorrow.';
  end if;
  insert into public.friendships (requester, addressee, intro) values (auth.uid(), target, intro) on conflict do nothing;
end $$;

revoke all on function public.partner_wants(jsonb, jsonb) from public, anon;
revoke all on function public.partner_fits(jsonb, jsonb) from public, anon;
grant execute on function public.partner_wants(jsonb, jsonb), public.partner_fits(jsonb, jsonb) to authenticated;
