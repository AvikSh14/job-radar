-- Job Radar schema. Run once in Supabase: SQL Editor > New query > Run.
-- No secrets in this file. Safe for a public repo.

create table if not exists jobs (
  id             text primary key,          -- "<source>:<slug>", e.g. "arbeitnow:android-dev-123"
  company        text not null,
  title          text not null,
  location       text,
  remote         boolean default false,
  track          text not null default 'germany' check (track in ('germany','bigtech','europe')),
  url            text not null,
  source         text not null,
  posted_at      timestamptz,
  description    text,                      -- plain text, trimmed, used for scoring
  fit_score      integer,                   -- 0..100, null = not scored yet
  fit_reason     text,
  resume_variant text,                      -- android | mobile_rn | backend | fullstack
  red_flags      text[] default '{}',
  status         text not null default 'new',
  skip_reason    text,
  first_seen_at  timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists jobs_first_seen_idx on jobs (first_seen_at desc);
create index if not exists jobs_unscored_idx on jobs (id) where fit_score is null;

create table if not exists runs (
  id            bigint generated always as identity primary key,
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  fetched_count integer default 0,
  added_count   integer default 0,
  added_bigtech integer default 0,
  added_europe  integer default 0,
  errors        text
);

-- Starred jobs live apart so a scan never overwrites them.
create table if not exists shortlist (
  job_id     text primary key references jobs(id) on delete cascade,
  starred_at timestamptz not null default now()
);

-- Lock the tables down: n8n connects as the postgres role (bypasses RLS);
-- the public anon key gets nothing because no policies are defined.
alter table jobs enable row level security;
alter table runs enable row level security;
alter table shortlist enable row level security;

-- Candidate profile used in the scoring prompt. Kept in the database, not in the
-- repo, so the public code holds no personal details. Seed it with
-- supabase/seed-profile.example.sql (copy to seed-profile.local.sql, gitignored).
create table if not exists profile (
  id          text primary key default 'default',
  resume_text text not null,
  synced_at   timestamptz not null default now()
);
alter table profile enable row level security;
