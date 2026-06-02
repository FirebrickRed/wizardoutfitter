-- Community loadouts: a full outfit (gear per slot) for a school + level, shared
-- by players. Like gear submissions, they're pending until an admin approves —
-- so the public browse only ever shows approved ones. Run once in the SQL editor.
create table if not exists loadout (
  id          bigint generated always as identity primary key,
  title       text not null,
  author      text,                              -- optional freeform display name
  school      text not null default 'Any',
  level       int  not null default 0,
  kind        text not null default 'stats',     -- 'stats' | 'style'
  items       jsonb not null default '{}'::jsonb, -- { slot: { gear_id, name, school } }
  note        text,
  status      text not null default 'pending',   -- pending | approved | rejected
  reviewer    text,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists loadout_status_kind_idx on loadout (status, kind, created_at);

alter table loadout enable row level security;
-- Public reads only APPROVED loadouts; pending/rejected are service-role-only.
drop policy if exists "public read approved loadouts" on loadout;
create policy "public read approved loadouts" on loadout for select using (status = 'approved');
