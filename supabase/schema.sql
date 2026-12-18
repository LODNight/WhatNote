-- WhatNote Personal — Supabase PostgreSQL Schema + Row Level Security (RLS)
-- Chạy file này trong Supabase SQL Editor khi bật đồng bộ (Giai đoạn 3).

create table if not exists public.wn_transactions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('expense', 'income')),
  amount integer not null check (amount > 0),
  category text not null,
  date date not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wn_tasks (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  date date not null,
  start_time text,
  end_time text,
  gcal_event_id text,
  gcal_calendar_id text,
  completed boolean not null default false,
  completed_at timestamptz,
  recurrence text not null default 'none' check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  color text,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wn_goals (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  deadline date,
  color text not null default 'yellow',
  steps jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.wn_transactions enable row level security;
alter table public.wn_tasks enable row level security;
alter table public.wn_goals enable row level security;

create policy "Users manage own transactions"
  on public.wn_transactions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own tasks"
  on public.wn_tasks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own goals"
  on public.wn_goals for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_wn_transactions_user_updated on public.wn_transactions(user_id, updated_at);
create index if not exists idx_wn_tasks_user_updated on public.wn_tasks(user_id, updated_at);
create index if not exists idx_wn_goals_user_updated on public.wn_goals(user_id, updated_at);
