-- OkClient - Fase 1: Schema iniziale Supabase PostgreSQL

-- Estensione per generazione UUID
create extension if not exists "pgcrypto";

-- 1. Tabella profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  preferred_language text not null default 'it',
  created_at timestamptz not null default now()
);

-- 2. Tabella clients
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  contact_email text,
  language_code text not null default 'it',
  public_token uuid not null unique default gen_random_uuid(),
  reminder_days integer not null default 3,
  created_at timestamptz not null default now()
);

create index if not exists clients_user_id_idx on public.clients (user_id);
create index if not exists clients_public_token_idx on public.clients (public_token);

-- 3. Tabella posts
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  channel text not null check (channel in ('instagram', 'facebook', 'tiktok', 'linkedin', 'x', 'other')),
  scheduled_date timestamptz,
  image_url text,
  caption text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'changes_requested')),
  client_feedback text,
  last_reminded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists posts_client_id_idx on public.posts (client_id);
create index if not exists posts_status_idx on public.posts (status);

-- Trigger per aggiornare automaticamente updated_at su posts
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_posts_updated_at on public.posts;
create trigger set_posts_updated_at
  before update on public.posts
  for each row
  execute function public.handle_updated_at();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.posts enable row level security;

-- Policy per profiles: il social media manager legge e modifica solo il proprio profilo
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Policy per clients: il social media manager gestisce solo i propri clienti
create policy "clients_select_own"
  on public.clients for select
  to authenticated
  using (auth.uid() = user_id);

create policy "clients_insert_own"
  on public.clients for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "clients_update_own"
  on public.clients for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "clients_delete_own"
  on public.clients for delete
  to authenticated
  using (auth.uid() = user_id);

-- Policy per posts: il social media manager gestisce solo i post dei propri clienti
create policy "posts_select_own"
  on public.posts for select
  to authenticated
  using (
    exists (
      select 1 from public.clients c
      where c.id = posts.client_id
        and c.user_id = auth.uid()
    )
  );

create policy "posts_insert_own"
  on public.posts for insert
  to authenticated
  with check (
    exists (
      select 1 from public.clients c
      where c.id = posts.client_id
        and c.user_id = auth.uid()
    )
  );

create policy "posts_update_own"
  on public.posts for update
  to authenticated
  using (
    exists (
      select 1 from public.clients c
      where c.id = posts.client_id
        and c.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.clients c
      where c.id = posts.client_id
        and c.user_id = auth.uid()
    )
  );

create policy "posts_delete_own"
  on public.posts for delete
  to authenticated
  using (
    exists (
      select 1 from public.clients c
      where c.id = posts.client_id
        and c.user_id = auth.uid()
    )
  );

-- ============================================================================
-- Preparazione Fase 3: Accesso pubblico tramite public_token (RPC predisposte)
-- ============================================================================
-- Nella Fase 3 attiveremo le RPC SECURITY DEFINER per consentire al cliente
-- finale di leggere i propri post e aggiornare status/client_feedback
-- esclusivamente passando un public_token valido, senza esporre le tabelle
-- direttamente al ruolo anon.
--
-- Esempio di firma prevista per la Fase 3:
--   public.get_client_posts_by_token(p_token uuid)
--   public.review_post_by_token(p_token uuid, p_post_id uuid, p_status text, p_feedback text)

-- ============================================================================
-- Supabase Storage: bucket post-images
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do nothing;

create policy "post_images_authenticated_upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'post-images');

create policy "post_images_authenticated_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'post-images' and auth.uid() = owner);

create policy "post_images_authenticated_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'post-images' and auth.uid() = owner);

create policy "post_images_public_read"
  on storage.objects for select
  to public
  using (bucket_id = 'post-images');
