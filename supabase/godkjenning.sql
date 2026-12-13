-- Godkjenning av nye butikker (mot scam). Kjør én gang i Supabase SQL Editor.
-- Butikkene som allerede er koblet til, regnes som godkjent. Nye butikker er skjult til Magnus godkjenner dem.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_name = 'stores' and column_name = 'approved') then
    alter table stores add column approved boolean not null default false;
    update stores set approved = true;
  end if;
end $$;
alter table stores add column if not exists review_notified_at timestamptz;
