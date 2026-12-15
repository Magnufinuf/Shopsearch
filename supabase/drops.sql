-- Drops: butikkene legger inn kommende slipp med dato, og brukere kan få e-post når de slippes.
-- Kjør én gang i Supabase: SQL Editor -> New query -> lim inn -> Run. Trygt å kjøre flere ganger.
create table if not exists drops (
  id bigint generated always as identity primary key,
  store_domain text not null,
  title text not null,
  description text,
  image_url text,
  url text,
  release_at timestamptz not null,
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists drops_release_idx on drops (release_at);
create index if not exists drops_store_idx on drops (store_domain);

create table if not exists drop_alerts (
  drop_id bigint not null references drops (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (drop_id, user_id)
);

-- Bare serveren (med den hemmelige nøkkelen) kommer til.
alter table drops enable row level security;
alter table drop_alerts enable row level security;
