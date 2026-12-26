-- Project collaboration membership and private Supabase Realtime authorization.
create table if not exists public.nexus_project_members (
  project_id uuid not null references public.nexus_projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'editor' check (role in ('editor', 'viewer')),
  added_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index if not exists nexus_project_members_user_idx
  on public.nexus_project_members (user_id, project_id);
alter table public.nexus_project_members enable row level security;
revoke all on public.nexus_project_members from anon, public;
grant select, insert, delete on public.nexus_project_members to authenticated;
drop policy if exists "Project owners and members can view membership" on public.nexus_project_members;
create policy "Project owners and members can view membership"
  on public.nexus_project_members for select to authenticated
  using (
    exists (select 1 from public.nexus_projects p
      where p.id = project_id and p.owner_id = (select auth.uid()))
    or user_id = (select auth.uid())
  );
drop policy if exists "Project owners can add members" on public.nexus_project_members;
create policy "Project owners can add members"
  on public.nexus_project_members for insert to authenticated
  with check (
    added_by = (select auth.uid())
    and exists (select 1 from public.nexus_projects p
      where p.id = project_id and p.owner_id = (select auth.uid()))
  );
drop policy if exists "Project owners can remove members" on public.nexus_project_members;
create policy "Project owners can remove members"
  on public.nexus_project_members for delete to authenticated
  using (
    exists (select 1 from public.nexus_projects p
      where p.id = project_id and p.owner_id = (select auth.uid()))
  );

-- Private channels are accessible only to the project owner or a listed member.
drop policy if exists "Project collaborators can receive realtime messages" on realtime.messages;
create policy "Project collaborators can receive realtime messages"
  on realtime.messages for select to authenticated
  using (
    exists (
      select 1 from public.nexus_projects p
      where realtime.topic() = 'nexus-project:' || p.id::text
        and (p.owner_id = (select auth.uid()) or exists (
          select 1 from public.nexus_project_members m
          where m.project_id = p.id and m.user_id = (select auth.uid())
        ))
    )
  );
drop policy if exists "Project collaborators can send realtime messages" on realtime.messages;
create policy "Project collaborators can send realtime messages"
  on realtime.messages for insert to authenticated
  with check (
    exists (
      select 1 from public.nexus_projects p
      where realtime.topic() = 'nexus-project:' || p.id::text
        and (p.owner_id = (select auth.uid()) or exists (
          select 1 from public.nexus_project_members m
          where m.project_id = p.id and m.user_id = (select auth.uid())
            and m.role = 'editor'
        ))
    )
  );
