-- SwingLab Supabase Schema: User Profiles & Cloud Swing Sessions
-- Run this in Supabase SQL Editor (or via `supabase db push`).

create extension if not exists "pgcrypto";

-- 1. User Profiles (linked 1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  handicap_bracket text not null default 'Mid (5–15)',
  handicap_index numeric(4,1) not null default 10.0,
  subscription_tier text not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Auto-create profile when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, handicap_bracket)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'handicap_bracket', 'Mid (5–15)')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Cloud Swing Sessions (stores analyzed batches per user)
create table if not exists public.swing_sessions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  club_type text not null,
  view_mode text not null,
  shot_count integer not null default 1,
  consistency_pct integer not null default 0,
  avg_carry_yards numeric(5,1) not null default 0,
  plane_angle_deg numeric(5,1) not null default 0,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_swing_sessions_user_created
  on public.swing_sessions (user_id, created_at desc);

alter table public.swing_sessions enable row level security;

create policy "Users can view own swing sessions"
  on public.swing_sessions for select
  using (auth.uid() = user_id);

create policy "Users can insert own swing sessions"
  on public.swing_sessions for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own swing sessions"
  on public.swing_sessions for delete
  using (auth.uid() = user_id);
