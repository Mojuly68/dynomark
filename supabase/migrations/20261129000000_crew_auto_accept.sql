-- Crew: accounts that accept friend requests automatically (the studio's own account), so App Review and new
-- climbers can see a working feed straight away. Requests to anyone else stay "pending" until accepted as before.
-- Add an account once it exists:  insert into public.auto_accept (id) select id from public.profiles where username = '<name>';

create table if not exists public.auto_accept (id uuid primary key references public.profiles (id) on delete cascade);
alter table public.auto_accept enable row level security; -- no policies: climbers can't read or change it
revoke all on public.auto_accept from anon, authenticated;

-- AFTER insert: the request policy only lets climbers insert 'pending' rows, so the row is accepted just after.
create or replace function public.auto_accept_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' and exists (select 1 from public.auto_accept a where a.id = new.addressee)
     and not exists (select 1 from public.blocks b where (b.blocker = new.requester and b.blocked = new.addressee)
                                                      or (b.blocker = new.addressee and b.blocked = new.requester)) then
    update public.friendships set status = 'accepted', accepted_at = now()
     where requester = new.requester and addressee = new.addressee and status = 'pending';
  end if;
  return null;
end $$;
revoke all on function public.auto_accept_request() from public, anon, authenticated;

drop trigger if exists friendships_auto_accept on public.friendships;
create trigger friendships_auto_accept after insert on public.friendships
  for each row execute function public.auto_accept_request();
