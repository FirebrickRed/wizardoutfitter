-- Per-school, per-level base wizard stats (migrated from the Firebase "BaseStats"
-- collection). A wizard's total stats = base_stats + equipped gear bonuses.
-- `school` matches the gear/wizard school casing ("Fire", "Ice", ...).
--
-- Standalone migration — run this once in the Supabase SQL editor. (Kept separate
-- from schema.sql so you don't have to re-run the gear DDL.)
create table if not exists base_stats (
  school          text not null,
  level           int  not null,
  health          int,
  mana            int,
  energy          int,
  pip_conversion  int,
  pip_chance      int,
  training_points int,
  primary key (school, level)
);

alter table base_stats enable row level security;
drop policy if exists "public read base_stats" on base_stats;
create policy "public read base_stats" on base_stats for select using (true);
