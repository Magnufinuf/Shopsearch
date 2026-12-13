-- Scavenger Boost (149 kr/mnd): butikkens produkter vises høyere opp. Kjør én gang i Supabase SQL Editor.
alter table stores add column if not exists boost_subscription_id text;
alter table stores add column if not exists boosted_until timestamptz;
