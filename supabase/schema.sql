-- Wizard Outfitter — gear schema for Supabase (Postgres).
-- Run this once in the Supabase SQL editor (or via the CLI) before migrating data.
-- Safe to re-run: uses "if not exists" / "create or replace" throughout.

-- Substring name search ("%fire%") uses trigram indexes.
create extension if not exists pg_trgm;

-- ─────────────────────────────────────────────────────────────────────────────
-- gear: one row per item. Display-oriented + core (level/school/type) filters.
-- Open-ended data (bonuses, obtained_by, equipment_set, selling_price) is JSONB
-- so new bonus types / obtainment methods (e.g. "Crafted") need no migration.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists gear (
  id             bigint generated always as identity primary key,
  name           text    not null,
  type           text    not null,                 -- route slug: 'hats', 'robes', ...
  school         text    not null default 'Any',
  level          int     not null default 0,       -- LevelRequirement

  -- Independent flags (an item may be sellable but not auctionable/tradeable).
  is_auctionable boolean not null default false,
  is_tradeable   boolean not null default false,
  is_sellable    boolean not null default false,
  is_retired     boolean not null default false,

  pvp_rank       text,                              -- null when the item has none
  note           text,                              -- freeform note (may be HTML)

  -- The story quest that grants this item (null for items with no quest, or
  -- whose quest is a side quest not present in story_quests). One column rather
  -- than a join table because an item maps to at most one quest in the data.
  story_quest_id bigint references story_quests(id),

  bonuses        jsonb   not null default '{}'::jsonb,  -- raw map, for card display
  obtained_by    jsonb,                                 -- crown shop / drop / quest / craft / ...
  equipment_set  jsonb,                                 -- set membership (distinct from obtained_by)
  selling_price  jsonb,                                 -- raw { HighestSell, LowestSell }

  -- Forward-compat for the future submission/approval flow.
  source         text    not null default 'scrape',     -- 'scrape' | 'submission'
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  unique (type, name)
);

-- Add the quest link to an already-created gear table too (safe to re-run).
alter table gear add column if not exists story_quest_id bigint references story_quests(id);

-- An earlier draft used a join table; the single column above replaces it.
drop table if exists gear_story_quest;

create index if not exists gear_type_level_idx  on gear (type, level);
create index if not exists gear_school_idx       on gear (school);
create index if not exists gear_story_quest_idx  on gear (story_quest_id);
create index if not exists gear_name_trgm_idx    on gear using gin (lower(name) gin_trgm_ops);

-- ─────────────────────────────────────────────────────────────────────────────
-- gear_stat: parsed numeric bonuses, one row per (item, stat). Powers all
-- numeric filters. `stat` is a slug of the bonus name (e.g. 'health',
-- 'power_pip', 'fire_damage'); `unit` distinguishes flat from percent values.
-- Adding a new filter needs no schema change — just a new stat slug.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists gear_stat (
  gear_id bigint  not null references gear(id) on delete cascade,
  stat    text    not null,
  value   numeric not null,
  unit    text    not null default 'flat',          -- 'flat' | 'percent'
  primary key (gear_id, stat)
);

create index if not exists gear_stat_stat_value_idx on gear_stat (stat, value);

-- ─────────────────────────────────────────────────────────────────────────────
-- Read-only public access. Writes go through the service-role key (migration /
-- future admin tooling), which bypasses RLS.
-- ─────────────────────────────────────────────────────────────────────────────
alter table gear      enable row level security;
alter table gear_stat enable row level security;

drop policy if exists "public read gear" on gear;
create policy "public read gear" on gear for select using (true);

drop policy if exists "public read gear_stat" on gear_stat;
create policy "public read gear_stat" on gear_stat for select using (true);

-- ─────────────────────────────────────────────────────────────────────────────
-- search_gear: the single filtered/paginated query the app calls.
--   p_stats is a JSON array of { "stat": <slug>, "min": <number> }; an item must
--   satisfy ALL of them. count(*) over() returns the total for pagination.
-- ─────────────────────────────────────────────────────────────────────────────
-- Drop the older signature so adding sort params replaces rather than overloads.
drop function if exists search_gear(text, text, text, int, int, jsonb, int, int);

create or replace function search_gear(
  p_type      text    default null,
  p_name      text    default null,
  p_school    text    default null,
  p_level_min int     default null,
  p_level_max int     default null,
  p_stats     jsonb   default '[]'::jsonb,
  p_sort      text    default 'name',   -- 'name' | 'name_desc' | 'level' | 'level_desc' | 'stat'
  p_sort_stat text    default null,     -- stat slug to sort by when p_sort = 'stat'
  p_limit     int     default 15,
  p_offset    int     default 0
)
returns table (
  total          bigint,
  id             bigint,
  name           text,
  type           text,
  school         text,
  level          int,
  is_auctionable boolean,
  is_tradeable   boolean,
  is_sellable    boolean,
  is_retired     boolean,
  pvp_rank       text,
  note           text,
  bonuses        jsonb,
  obtained_by    jsonb,
  equipment_set  jsonb,
  selling_price  jsonb
)
language sql
stable
as $$
  with filtered as (
    select g.*
    from gear g
    where (p_type      is null or g.type = p_type)
      and (p_school    is null or g.school = p_school)
      and (p_level_min is null or g.level >= p_level_min)
      and (p_level_max is null or g.level <= p_level_max)
      and (p_name      is null or lower(g.name) like '%' || lower(p_name) || '%')
      and not exists (
        select 1
        from jsonb_array_elements(coalesce(p_stats, '[]'::jsonb)) f
        where not exists (
          select 1 from gear_stat s
          where s.gear_id = g.id
            and s.stat = (f ->> 'stat')
            and s.value >= (f ->> 'min')::numeric
        )
      )
  )
  select
    count(*) over() as total,
    f.id, f.name, f.type, f.school, f.level,
    f.is_auctionable, f.is_tradeable, f.is_sellable, f.is_retired,
    f.pvp_rank, f.note, f.bonuses, f.obtained_by, f.equipment_set, f.selling_price
  from filtered f
  order by
    case when p_sort = 'name'       then f.name  end asc,
    case when p_sort = 'name_desc'  then f.name  end desc,
    case when p_sort = 'level'      then f.level end asc,
    case when p_sort = 'level_desc' then f.level end desc,
    case when p_sort = 'stat'
      then (select s.value from gear_stat s where s.gear_id = f.id and s.stat = p_sort_stat)
    end desc nulls last,
    f.name  -- stable tiebreaker / default
  limit p_limit offset p_offset;
$$;

grant execute on function search_gear to anon, authenticated;
