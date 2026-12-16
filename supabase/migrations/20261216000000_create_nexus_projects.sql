create table if not exists public.nexus_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Untitled Project' check (char_length(name) between 1 and 120),
  project_data jsonb not null default '{"version":1,"scene":{"objects":[]}}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists nexus_projects_owner_updated_idx
  on public.nexus_projects (owner_id, updated_at desc);
alter table public.nexus_projects enable row level security;
revoke all on public.nexus_projects from anon, public;
grant select, insert, update, delete on public.nexus_projects to authenticated;
drop policy if exists "Owners can read their projects" on public.nexus_projects;
drop policy if exists "Owners can create their projects" on public.nexus_projects;
drop policy if exists "Owners can update their projects" on public.nexus_projects;
drop policy if exists "Owners can delete their projects" on public.nexus_projects;
create policy "Owners can read their projects" on public.nexus_projects
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners can create their projects" on public.nexus_projects
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owners can update their projects" on public.nexus_projects
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "Owners can delete their projects" on public.nexus_projects
  for delete to authenticated using ((select auth.uid()) = owner_id);
create or replace function public.set_nexus_project_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists set_nexus_project_updated_at on public.nexus_projects;
create trigger set_nexus_project_updated_at before update on public.nexus_projects
  for each row execute function public.set_nexus_project_updated_at();
