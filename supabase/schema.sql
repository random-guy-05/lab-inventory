-- Lab Inventory database. Safe to run more than once.
-- Browsers never read these tables directly: row level security is on with no policies,
-- so every read and write goes through the `workspace` edge function, which checks roles and validates changes.

create table if not exists public.labs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  revision integer not null default 0,
  inventory jsonb not null,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.memberships (
  lab_id uuid not null references public.labs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  email text not null default '',
  role text not null check (role in ('owner', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (lab_id, user_id),
  unique (lab_id, name)
);
create index if not exists memberships_user on public.memberships (user_id);

create table if not exists public.invites (
  code text primary key,
  lab_id uuid not null references public.labs on delete cascade,
  role text not null check (role in ('editor', 'viewer')),
  created_by uuid references auth.users on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists invites_lab on public.invites (lab_id);

create table if not exists public.alert_preferences (
  lab_id uuid not null,
  user_id uuid not null,
  payload jsonb not null,
  primary key (lab_id, user_id),
  foreign key (lab_id, user_id) references public.memberships (lab_id, user_id) on delete cascade
);

alter table public.labs enable row level security;
alter table public.memberships enable row level security;
alter table public.invites enable row level security;
alter table public.alert_preferences enable row level security;
revoke all on public.labs, public.memberships, public.invites, public.alert_preferences from anon, authenticated;
