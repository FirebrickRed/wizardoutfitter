-- Gear submissions: public uploads of in-game item screenshots, reviewed by an
-- admin before anything enters `gear`. RLS is ON with NO policies, so only the
-- service-role key (used by server routes) can read/write — submissions stay
-- private. Standalone migration — run once in the Supabase SQL editor.
create table if not exists gear_submission (
  id             bigint generated always as identity primary key,
  status         text not null default 'pending',  -- pending | approved | rejected
  image_path     text,                              -- object path in the storage bucket
  note           text,                              -- optional submitter note
  parsed         jsonb,                             -- admin-entered draft (name/type/school/level/bonuses)
  target_gear_id bigint references gear(id) on delete set null, -- set when updating existing gear
  submitted_by   text,                              -- null for anonymous (future: user id)
  reviewer       text,
  created_at     timestamptz not null default now(),
  reviewed_at    timestamptz
);

create index if not exists gear_submission_status_idx on gear_submission (status, created_at);

alter table gear_submission enable row level security;
-- Intentionally no policies: only the service-role key (server) may access it.
