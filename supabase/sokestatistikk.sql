-- Søkestatistikk: hva folk søker etter (anonymt – ingen bruker, konto eller IP lagres).
-- Brukes til å se populære søk og søk uten treff (hvilke butikker vi bør skaffe).
-- Kjør i Supabase: SQL Editor -> New query -> lim inn -> Run.
create table if not exists search_log (
  id bigint generated always as identity primary key,
  query text not null,
  results integer not null default 0,
  via text not null default 'smart',
  lang text,
  created_at timestamptz not null default now()
);
create index if not exists search_log_created_idx on search_log (created_at desc);
-- Bare serveren (med den hemmelige nøkkelen) kan lese og skrive.
alter table search_log enable row level security;
