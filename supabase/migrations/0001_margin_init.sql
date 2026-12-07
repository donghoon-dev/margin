-- Margin v0.1.0 initial schema (ADR 0003, ADR 0004, ADR 0005).
-- Co-hosted inside `hankkeut` Supabase project, strictly isolated in PostgreSQL schema `margin`.
-- Safe to run multiple times (idempotent). Never creates or alters objects in `public`.

create schema if not exists margin;

-- Expose schema usage strictly to signed-in users (`anon` gets zero access).
revoke all on schema margin from public, anon, authenticated;
grant usage on schema margin to authenticated;

-- ───────────── 1. articles ─────────────
create table if not exists margin.articles (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title            text not null check (char_length(title) between 1 and 160),
  source_type      text not null check (source_type in ('url', 'paste', 'ocr', 'exam')),
  source_url       text check (source_url is null or char_length(source_url) <= 2048),
  source_label     text check (source_label is null or char_length(source_label) <= 160),
  language         text not null check (language in ('ko', 'en', 'ja')),
  paragraphs       jsonb not null check (jsonb_typeof(paragraphs) = 'array' and jsonb_array_length(paragraphs) >= 1),
  tags             text[] not null default '{}',
  reference_points jsonb,
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists articles_user_created_idx
  on margin.articles (user_id, created_at desc);

-- ───────────── 2. annotations (paragraph + TextQuoteSelector) ─────────────
create table if not exists margin.annotations (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  article_id      uuid not null references margin.articles (id) on delete cascade,
  paragraph_index integer not null check (paragraph_index >= 0),
  quote_text      text not null default '' check (char_length(quote_text) <= 1000),
  prefix_text     text not null default '' check (char_length(prefix_text) <= 80),
  suffix_text     text not null default '' check (char_length(suffix_text) <= 80),
  kind            text not null check (kind in ('thought', 'question', 'counter')),
  note            text not null check (char_length(note) between 1 and 2000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists annotations_article_idx
  on margin.annotations (article_id, paragraph_index, created_at);

-- ───────────── 3. outputs ─────────────
create table if not exists margin.outputs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  article_id      uuid not null references margin.articles (id) on delete cascade,
  output_type     text not null check (output_type in ('thesis', 'summary')),
  output_language text not null check (output_language in ('ko', 'en', 'ja')),
  content         text not null check (char_length(content) between 1 and 6000),
  created_at      timestamptz not null default now()
);

create index if not exists outputs_article_created_idx
  on margin.outputs (article_id, created_at desc);

create index if not exists outputs_user_created_idx
  on margin.outputs (user_id, created_at desc);

-- ───────────── 4. feedbacks ─────────────
create table if not exists margin.feedbacks (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  output_id           uuid not null unique references margin.outputs (id) on delete cascade,
  comprehension_score integer not null check (comprehension_score between 0 and 100),
  expression_score    integer not null check (expression_score between 0 and 100),
  rubric_breakdown    jsonb not null,
  strengths_ko        jsonb not null default '[]'::jsonb,
  missed_points_ko    jsonb not null default '[]'::jsonb,
  rewrites            jsonb not null default '[]'::jsonb,
  coaching_ko         text not null check (char_length(coaching_ko) <= 2000),
  model_version       text not null,
  created_at          timestamptz not null default now()
);

create index if not exists feedbacks_user_created_idx
  on margin.feedbacks (user_id, created_at desc);

-- ───────────── 5. cards (Built-In SRS) ─────────────
create table if not exists margin.cards (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  article_id       uuid references margin.articles (id) on delete set null,
  card_type        text not null check (card_type in ('word', 'expression', 'concept')),
  language         text not null check (language in ('ko', 'en', 'ja')),
  front_text       text not null check (char_length(front_text) between 1 and 300),
  back_text        text not null check (char_length(back_text) between 1 and 1500),
  context_sentence text not null default '' check (char_length(context_sentence) <= 600),
  due_at           timestamptz not null default now(),
  interval_days    double precision not null default 0 check (interval_days >= 0),
  ease_factor      double precision not null default 2.5 check (ease_factor >= 1.3),
  reps             integer not null default 0 check (reps >= 0),
  lapses           integer not null default 0 check (lapses >= 0),
  last_reviewed_at timestamptz,
  created_at       timestamptz not null default now()
);

create index if not exists cards_user_due_idx
  on margin.cards (user_id, due_at asc);

-- ───────────── 6. sessions ─────────────
create table if not exists margin.sessions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date      date not null,
  article_id      uuid references margin.articles (id) on delete set null,
  activity_kind   text not null check (activity_kind in ('read_grade', 'srs_review')),
  completed_steps text[] not null default '{}',
  created_at      timestamptz not null default now()
);

create index if not exists sessions_user_date_idx
  on margin.sessions (user_id, local_date desc);

-- ───────────── Row Level Security & Explicit Grants ─────────────
alter table margin.articles enable row level security;
alter table margin.annotations enable row level security;
alter table margin.outputs enable row level security;
alter table margin.feedbacks enable row level security;
alter table margin.cards enable row level security;
alter table margin.sessions enable row level security;

revoke all on
  margin.articles,
  margin.annotations,
  margin.outputs,
  margin.feedbacks,
  margin.cards,
  margin.sessions
from public, anon, authenticated;

grant select, insert, update, delete on
  margin.articles,
  margin.annotations,
  margin.outputs,
  margin.feedbacks,
  margin.cards,
  margin.sessions
to authenticated;

drop policy if exists "articles: owner" on margin.articles;
create policy "articles: owner" on margin.articles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "annotations: owner" on margin.annotations;
create policy "annotations: owner" on margin.annotations
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "outputs: owner" on margin.outputs;
create policy "outputs: owner" on margin.outputs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "feedbacks: owner" on margin.feedbacks;
create policy "feedbacks: owner" on margin.feedbacks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "cards: owner" on margin.cards;
create policy "cards: owner" on margin.cards
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "sessions: owner" on margin.sessions;
create policy "sessions: owner" on margin.sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
