-- Private object storage with an owner-controlled public catalogue.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'nexus-assets',
  'nexus-assets',
  false,
  52428800,
  array['model/gltf-binary','model/gltf+json','application/octet-stream','text/plain','image/png','image/jpeg','image/webp','audio/mpeg','audio/wav','audio/ogg','audio/mp4']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.nexus_store_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  description text not null default '' check (char_length(description) <= 1000),
  storage_path text not null unique,
  content_type text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 52428800),
  license text not null check (license in ('CC0-1.0','CC-BY-4.0','CC-BY-SA-4.0','All-Rights-Reserved')),
  visibility text not null default 'private' check (visibility in ('private','public')),
  created_at timestamptz not null default now()
);
create index if not exists nexus_store_assets_public_created_idx
  on public.nexus_store_assets (created_at desc) where visibility = 'public';
create index if not exists nexus_store_assets_owner_created_idx
  on public.nexus_store_assets (owner_id, created_at desc);

alter table public.nexus_store_assets enable row level security;
revoke all on public.nexus_store_assets from anon, public;
grant select, insert, delete on public.nexus_store_assets to authenticated;
drop policy if exists "Public and owned assets are visible" on public.nexus_store_assets;
create policy "Public and owned assets are visible"
  on public.nexus_store_assets for select to authenticated
  using (visibility = 'public' or owner_id = (select auth.uid()));
drop policy if exists "Users can upload their own assets" on public.nexus_store_assets;
create policy "Users can upload their own assets"
  on public.nexus_store_assets for insert to authenticated
  with check (owner_id = (select auth.uid()));
drop policy if exists "Users can delete their own assets" on public.nexus_store_assets;
create policy "Users can delete their own assets"
  on public.nexus_store_assets for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Authenticated users can upload to their own asset folder" on storage.objects;
create policy "Authenticated users can upload to their own asset folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'nexus-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "Owners and public catalogue can read asset objects" on storage.objects;
create policy "Owners and public catalogue can read asset objects"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'nexus-assets'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.nexus_store_assets a
        where a.storage_path = name and a.visibility = 'public'
      )
    )
  );
drop policy if exists "Owners can delete their asset objects" on storage.objects;
create policy "Owners can delete their asset objects"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'nexus-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
