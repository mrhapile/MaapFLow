create extension if not exists pgcrypto;
do $$ begin create type public.project_role as enum ('engineer', 'reviewer'); exception when duplicate_object then null; end $$;
do $$ begin create type public.capture_source as enum ('typed', 'wispr', 'speech'); exception when duplicate_object then null; end $$;
do $$ begin create type public.capture_status as enum ('draft', 'processing', 'failed'); exception when duplicate_object then null; end $$;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(), name text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.project_memberships (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.project_role not null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index if not exists project_memberships_user_idx on public.project_memberships(user_id, project_id);
create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete cascade,
  name text not null, created_at timestamptz not null default now(), unique(project_id, name), unique(id, project_id)
);
create index if not exists locations_project_idx on public.locations(project_id);
create table if not exists public.boq_items (
  id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete cascade,
  code text not null, name text not null, item_type text not null default 'rcc_rectangular_slab' check (item_type = 'rcc_rectangular_slab'),
  created_at timestamptz not null default now(), unique(project_id, code), unique(id, project_id)
);
create index if not exists boq_items_project_idx on public.boq_items(project_id);
create table if not exists public.location_boq_items (
  project_id uuid not null, location_id uuid not null, boq_item_id uuid not null,
  primary key(location_id, boq_item_id),
  foreign key(location_id, project_id) references public.locations(id, project_id) on delete cascade,
  foreign key(boq_item_id, project_id) references public.boq_items(id, project_id) on delete cascade
);
create table if not exists public.captures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id), project_id uuid not null,
  location_id uuid not null, boq_item_id uuid not null,
  source public.capture_source not null check (source in ('typed', 'wispr')),
  raw_transcript text not null check (length(raw_transcript) between 1 and 10000),
  extraction jsonb not null default '{}'::jsonb,
  status public.capture_status not null default 'draft', idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  foreign key(project_id, user_id) references public.project_memberships(project_id, user_id),
  foreign key(location_id, project_id) references public.locations(id, project_id),
  foreign key(boq_item_id, project_id) references public.boq_items(id, project_id),
  unique(user_id, idempotency_key)
);
create index if not exists captures_project_created_idx on public.captures(project_id, created_at desc);
create index if not exists captures_user_created_idx on public.captures(user_id, created_at desc);

alter table public.projects enable row level security;
alter table public.project_memberships enable row level security;
alter table public.locations enable row level security;
alter table public.boq_items enable row level security;
alter table public.location_boq_items enable row level security;
alter table public.captures enable row level security;
drop policy if exists "members read assigned projects" on public.projects;
create policy "members read assigned projects" on public.projects for select to authenticated using (
  exists (select 1 from public.project_memberships pm where pm.project_id = id and pm.user_id = (select auth.uid()))
);
drop policy if exists "users read own project membership" on public.project_memberships;
create policy "users read own project membership" on public.project_memberships for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "members read assigned locations" on public.locations;
create policy "members read assigned locations" on public.locations for select to authenticated using (
  exists (select 1 from public.project_memberships pm where pm.project_id = project_id and pm.user_id = (select auth.uid()))
);
drop policy if exists "members read assigned boq" on public.boq_items;
create policy "members read assigned boq" on public.boq_items for select to authenticated using (
  exists (select 1 from public.project_memberships pm where pm.project_id = project_id and pm.user_id = (select auth.uid()))
);
drop policy if exists "members read location boq links" on public.location_boq_items;
create policy "members read location boq links" on public.location_boq_items for select to authenticated using (
  exists (select 1 from public.project_memberships pm where pm.project_id = project_id and pm.user_id = (select auth.uid()))
);
drop policy if exists "engineers create own captures" on public.captures;
create policy "engineers create own captures" on public.captures for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.project_memberships pm where pm.project_id = captures.project_id and pm.user_id = (select auth.uid()) and pm.role = 'engineer')
);
drop policy if exists "engineers and reviewers read assigned captures" on public.captures;
create policy "engineers and reviewers read assigned captures" on public.captures for select to authenticated using (
  user_id = (select auth.uid()) or exists (select 1 from public.project_memberships pm where pm.project_id = captures.project_id and pm.user_id = (select auth.uid()) and pm.role = 'reviewer')
);

-- Explicit Data API privileges for authenticated requests; row visibility remains controlled by RLS.
grant usage on schema public to authenticated;
grant select on public.projects, public.project_memberships, public.locations, public.boq_items, public.location_boq_items, public.captures to authenticated;
grant insert on public.captures to authenticated;
