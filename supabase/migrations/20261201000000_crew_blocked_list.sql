-- Crew: let a climber see who they blocked, so Sharing & privacy can list them and Unblock works.
-- profiles_read hid a profile from BOTH sides of a block, so the blocked list came back with no name and no id.
-- Now: the person who blocked can still read that one profile (username, first name, home gym). The blocked
-- person still can't see the blocker. Posts, photos, requests and friendships are unchanged (all still refused).
-- Fixes app versions 1.3 and 1.4 too, without an update. RUN 30 Nov 2026 (dynomark-crew).

create or replace function public.i_blocked(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  -- Only ever answers for the signed-in climber's own blocks.
  select exists (select 1 from public.blocks b where b.blocker = auth.uid() and b.blocked = other);
$$;
revoke all on function public.i_blocked(uuid) from public, anon;
grant execute on function public.i_blocked(uuid) to authenticated;

alter policy profiles_read on public.profiles
  using (id = auth.uid() or not public.is_blocked_between(auth.uid(), id) or public.i_blocked(id));
