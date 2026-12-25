-- Immutable cloud snapshots created automatically before each project update.
create table if not exists public.nexus_project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.nexus_projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_data jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists nexus_project_versions_project_created_idx
  on public.nexus_project_versions (project_id, created_at desc);

alter table public.nexus_project_versions enable row level security;
revoke all on public.nexus_project_versions from anon, public, authenticated;
grant select on public.nexus_project_versions to authenticated;

drop policy if exists "Owners can read their project versions" on public.nexus_project_versions;
create policy "Owners can read their project versions"
  on public.nexus_project_versions
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create or replace function public.snapshot_nexus_project_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.nexus_project_versions (project_id, owner_id, project_data)
  values (old.id, old.owner_id, old.project_data);

  delete from public.nexus_project_versions
  where project_id = old.id
    and id not in (
      select id
      from public.nexus_project_versions
      where project_id = old.id
      order by created_at desc, id desc
      offset 50
    );

  return new;
end;
$$;

drop trigger if exists snapshot_nexus_project_before_update on public.nexus_projects;
create trigger snapshot_nexus_project_before_update
  before update on public.nexus_projects
  for each row
  when (old.project_data is distinct from new.project_data)
  execute function public.snapshot_nexus_project_before_update();
