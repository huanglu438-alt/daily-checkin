-- Supabase schema for My IELTS Journey
-- Run this in Supabase SQL Editor after creating a project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.vocabulary_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  word text not null,
  normalized_word text not null,
  meaning text,
  example_sentence text,
  source text not null default 'manual',
  source_photo_path text,
  status text not null default 'new' check (status in ('new','learning','mastered')),
  ease_factor numeric(4,2) not null default 2.5,
  interval_days integer not null default 0,
  repetitions integer not null default 0,
  next_review_at date not null default current_date,
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique(user_id, normalized_word)
);
create index if not exists vocabulary_due_idx on public.vocabulary_words(user_id, next_review_at);

create table if not exists public.vocabulary_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  word_id uuid not null references public.vocabulary_words(id) on delete cascade,
  rating text not null check (rating in ('again','hard','good','easy')),
  reviewed_at timestamptz not null default now(),
  next_review_at date
);
create index if not exists vocabulary_reviews_user_date_idx on public.vocabulary_reviews(user_id, reviewed_at desc);

create table if not exists public.vocabulary_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  photo_path text not null,
  extracted_text jsonb,
  proposed_words jsonb,
  status text not null default 'uploaded' check (status in ('uploaded','reviewing','confirmed','failed')),
  created_at timestamptz not null default now()
);

create table if not exists public.speaking_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  season text not null,
  part integer not null check (part between 1 and 3),
  topic text not null,
  prompt text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.speaking_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id uuid references public.speaking_topics(id) on delete set null,
  recording_path text,
  transcript text,
  fluency_score numeric(3,1),
  lexical_score numeric(3,1),
  grammar_score numeric(3,1),
  pronunciation_score numeric(3,1),
  estimated_band numeric(3,1),
  feedback jsonb,
  attempted_at timestamptz not null default now()
);

create table if not exists public.practice_tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  skill text not null check (skill in ('listening','reading')),
  source text,
  test_name text,
  correct_answers integer not null check (correct_answers >= 0),
  total_questions integer not null default 40 check (total_questions > 0),
  estimated_band numeric(3,1),
  duration_minutes integer,
  timed boolean not null default false,
  notes text,
  completed_at date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists practice_tests_user_skill_date_idx on public.practice_tests(user_id, skill, completed_at);

create table if not exists public.study_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_path text not null,
  category text not null default 'journal' check (category in ('vocabulary','writing','mistakes','speaking','journal','other')),
  caption text,
  taken_at date not null default current_date,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.vocabulary_words enable row level security;
alter table public.vocabulary_reviews enable row level security;
alter table public.vocabulary_imports enable row level security;
alter table public.speaking_topics enable row level security;
alter table public.speaking_attempts enable row level security;
alter table public.practice_tests enable row level security;
alter table public.study_photos enable row level security;

do $$
declare t text;
begin
 foreach t in array array['profiles','vocabulary_words','vocabulary_reviews','vocabulary_imports','speaking_topics','speaking_attempts','practice_tests','study_photos'] loop
  execute format('drop policy if exists "Users manage own %I" on public.%I',t,t);
  execute format('create policy "Users manage own %I" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)',t,t);
 end loop;
end $$;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values
 ('vocabulary-notes','vocabulary-notes',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf']),
 ('speaking-recordings','speaking-recordings',false,52428800,array['audio/mp4','audio/mpeg','audio/wav','audio/webm','audio/x-m4a']),
 ('study-photos','study-photos',false,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "Users access own private study files" on storage.objects;
create policy "Users access own private study files" on storage.objects
for all to authenticated
using (bucket_id in ('vocabulary-notes','speaking-recordings','study-photos') and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id in ('vocabulary-notes','speaking-recordings','study-photos') and (storage.foldername(name))[1] = auth.uid()::text);
