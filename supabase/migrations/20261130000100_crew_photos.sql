-- Crew 1.4: optional profile photos, seen by accepted friends only. Off until a climber adds one.
-- Small JPEG (about 10 KB) stored with the account; deleting the photo or the account removes it at once.
-- RUN 29 Nov 2026 (dynomark-crew). Apps without this migration show initials and no photo setting.

create table if not exists public.crew_photos (
  id uuid primary key references public.profiles (id) on delete cascade,
  photo text not null check (char_length(photo) <= 40000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$'),
  updated_at timestamptz not null default now()
);
alter table public.crew_photos enable row level security;

-- You and your accepted friends (are_friends is false once either side blocks).
drop policy if exists crew_photos_read on public.crew_photos;
create policy crew_photos_read on public.crew_photos for select to authenticated
  using (id = auth.uid() or public.are_friends(auth.uid(), id));
drop policy if exists crew_photos_add on public.crew_photos;
create policy crew_photos_add on public.crew_photos for insert to authenticated with check (id = auth.uid());
drop policy if exists crew_photos_change on public.crew_photos;
create policy crew_photos_change on public.crew_photos for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists crew_photos_remove on public.crew_photos;
create policy crew_photos_remove on public.crew_photos for delete to authenticated using (id = auth.uid());

revoke all on public.crew_photos from anon, authenticated;
grant select, insert, update, delete on public.crew_photos to authenticated;
