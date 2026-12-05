create table public.profile_cvs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  file_name text not null check (char_length(btrim(file_name)) between 1 and 255),
  text text not null check (char_length(btrim(text)) between 1 and 200000),
  page_count integer not null check (page_count between 1 and 25),
  imported_at timestamptz not null default now()
);

alter table public.profile_cvs enable row level security;

revoke all on public.profile_cvs from public, anon, authenticated;
grant select, insert, update, delete on public.profile_cvs to authenticated;

create policy "Users manage their own CV"
  on public.profile_cvs for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
