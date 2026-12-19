-- JobMeDaddy Phase 2: Outreach Logs (Cold Email & WhatsApp tracking)

create table if not exists public.outreach_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  client_id text not null,
  channel text not null check (channel in ('email', 'whatsapp')),
  recipient text not null,
  recipient_name text not null default '',
  role_title text not null default '',
  post_url text not null default '',
  subject text not null default '',
  message_body text not null default '',
  match_score integer,
  status text not null default 'sent' check (status in ('drafted', 'sent', 'failed')),
  sent_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, client_id)
);

create index if not exists idx_outreach_logs_user_sent on public.outreach_logs (user_id, sent_at desc);

alter table public.outreach_logs enable row level security;

create policy "Users manage own outreach_logs" on public.outreach_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
