create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  target_role text,
  skills jsonb not null default '[]'::jsonb check (jsonb_typeof(skills) = 'array')
);

alter table public.profiles enable row level security;

revoke all on public.profiles from public, anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;

create policy "Users manage their own profile"
  on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
