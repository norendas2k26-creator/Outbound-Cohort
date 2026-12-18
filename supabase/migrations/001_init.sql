-- SprintPulse initial schema, triggers, indexes, grants, and Row-Level Security
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Helper trigger function for maintaining updated_at timestamps
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  subscription_status text not null default 'trial',
  trial_ends_at timestamptz default (now() + interval '14 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. workspaces
-- ---------------------------------------------------------------------------
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  daily_send_cap int not null default 20 check (daily_send_cap > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workspaces_user_id
  on public.workspaces(user_id);

create trigger set_workspaces_updated_at
  before update on public.workspaces
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. cohorts
-- ---------------------------------------------------------------------------
create table if not exists public.cohorts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cohorts_workspace_id
  on public.cohorts(workspace_id);

create index if not exists idx_cohorts_user_id
  on public.cohorts(user_id);

create trigger set_cohorts_updated_at
  before update on public.cohorts
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. leads
-- ---------------------------------------------------------------------------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  cohort_id uuid references public.cohorts(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  company text,
  title text,
  email text,
  linkedin_url text,
  signal_note text,
  status text not null default 'queued' check (
    status in (
      'queued',
      'connected',
      'touch1_sent',
      'touch2_sent',
      'touch3_sent',
      'replied_positive',
      'replied_negative',
      'booked',
      'archived'
    )
  ),
  touch1_at timestamptz,
  touch2_at timestamptz,
  touch3_at timestamptz,
  next_followup_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_leads_workspace_id
  on public.leads(workspace_id);

create index if not exists idx_leads_cohort_id
  on public.leads(cohort_id);

create index if not exists idx_leads_user_id
  on public.leads(user_id);

create index if not exists idx_leads_status
  on public.leads(status);

create index if not exists idx_leads_next_followup_date
  on public.leads(next_followup_date);

create trigger set_leads_updated_at
  before update on public.leads
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Auto-create profile on auth.users signup
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, subscription_status, trial_ends_at)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    'trial',
    now() + interval '14 days'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Explicit Data API grants (opt-in table exposure for authenticated users)
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated, service_role;

revoke all on table
  public.profiles,
  public.workspaces,
  public.cohorts,
  public.leads
from public, anon;

grant select, insert, update, delete on table
  public.profiles,
  public.workspaces,
  public.cohorts,
  public.leads
to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Row-Level Security (RLS)
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.cohorts enable row level security;
alter table public.leads enable row level security;

-- profiles policies ((select auth.uid()) = id)
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "profiles_delete_own"
  on public.profiles
  for delete
  to authenticated
  using ((select auth.uid()) = id);

-- workspaces policies ((select auth.uid()) = user_id)
create policy "workspaces_select_own"
  on public.workspaces
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "workspaces_insert_own"
  on public.workspaces
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "workspaces_update_own"
  on public.workspaces
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "workspaces_delete_own"
  on public.workspaces
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- cohorts policies ((select auth.uid()) = user_id)
create policy "cohorts_select_own"
  on public.cohorts
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "cohorts_insert_own"
  on public.cohorts
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "cohorts_update_own"
  on public.cohorts
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "cohorts_delete_own"
  on public.cohorts
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- leads policies ((select auth.uid()) = user_id)
create policy "leads_select_own"
  on public.leads
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "leads_insert_own"
  on public.leads
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "leads_update_own"
  on public.leads
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "leads_delete_own"
  on public.leads
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
