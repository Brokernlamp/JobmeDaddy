-- JobMeDaddy Phase 2: Initial Postgres + RLS schema for Supabase

create extension if not exists pgcrypto;

-- 1. User profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  auth_provider text not null default 'email',
  plan text not null default 'free' check (plan in ('free', 'pro')),
  llm_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Resume profiles (multi-resume support)
create table if not exists public.resume_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  client_id text not null,
  label text not null default 'Default',
  parsed_json jsonb not null default '{}'::jsonb,
  raw_file_ref text,
  raw_file_name text,
  raw_file_type text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, client_id)
);

-- 3. Applications (system of record)
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  resume_profile_id uuid references public.resume_profiles(id) on delete set null,
  client_id text not null,
  job_title text not null,
  company text not null default '',
  source_portal text not null default '',
  job_url text not null,
  jd_raw_text text,
  jd_scraped_at timestamptz,
  match_score integer,
  score_label text,
  score_breakdown_json jsonb,
  status text not null default 'applied' check (status in ('applied', 'interview', 'offer', 'rejected', 'no_response')),
  applied_at timestamptz not null default now(),
  status_updated_at timestamptz not null default now(),
  follow_up_last_sent_at timestamptz,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, client_id)
);

-- 4. Learned form answers
create table if not exists public.learned_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  client_id text not null,
  label_key text not null default '',
  name_key text not null default '',
  context_key text not null default '',
  kind text not null default 'text' check (kind in ('text', 'textarea')),
  question_text_normalized text not null default '',
  label text not null default '',
  answer_text text not null,
  source text not null default 'typed' check (source in ('typed', 'corrected')),
  confirmed boolean not null default false,
  confidence integer not null default 1,
  site text not null default '',
  last_used_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, client_id)
);

-- 5. Interview prep (Milestone 6)
create table if not exists public.interview_preps (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  generated_questions_json jsonb not null default '[]'::jsonb,
  star_answer_drafts_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 6. Follow-up nudges (Milestone 3)
create table if not exists public.nudges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  application_id uuid not null references public.applications(id) on delete cascade,
  type text not null check (type in ('follow_up', 'stale_interview_prep', 'reminder')),
  scheduled_for timestamptz not null,
  dismissed_at timestamptz,
  acted_at timestamptz,
  created_at timestamptz not null default now()
);

-- 7. Short-lived extension linking codes (one-time use)
create table if not exists public.extension_link_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- 8. Long-lived extension sessions (hashed refresh tokens)
create table if not exists public.extension_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  refresh_token_hash text not null unique,
  device_label text not null default 'Chrome Extension',
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);

-- Indexes for sync queries
create index if not exists idx_applications_user_updated on public.applications (user_id, updated_at desc);
create index if not exists idx_learned_user_updated on public.learned_answers (user_id, updated_at desc);
create index if not exists idx_resumes_user_updated on public.resume_profiles (user_id, updated_at desc);
create index if not exists idx_ext_sessions_user on public.extension_sessions (user_id) where revoked_at is null;

-- Row-Level Security
alter table public.profiles enable row level security;
alter table public.resume_profiles enable row level security;
alter table public.applications enable row level security;
alter table public.learned_answers enable row level security;
alter table public.interview_preps enable row level security;
alter table public.nudges enable row level security;
alter table public.extension_link_codes enable row level security;
alter table public.extension_sessions enable row level security;

create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users manage own resume_profiles" on public.resume_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own applications" on public.applications
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own learned_answers" on public.learned_answers
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own interview_preps" on public.interview_preps
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own nudges" on public.nudges
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own link_codes" on public.extension_link_codes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own extension_sessions" on public.extension_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Auto-create profile on auth.users insert
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, auth_provider)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_app_meta_data ->> 'provider', 'email')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Private storage bucket for raw resume files
insert into storage.buckets (id, name, public)
values ('resumes', 'resumes', false)
on conflict (id) do nothing;

create policy "Users access own resume objects" on storage.objects
  for all using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
