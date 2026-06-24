-- Columns used by the admin import workbench. Run once in the Supabase SQL editor.
--
-- sockets        : jewel-socket TYPES the item has, e.g. ["Sword","Power","Sword"]
--                  (jewels actually socketed in are a later feature).
-- incomplete     : admin flag — "I saved this but it needs another pass."
-- incomplete_note: why (e.g. "double-check the item card").
alter table gear add column if not exists sockets jsonb default '[]'::jsonb;
alter table gear add column if not exists incomplete boolean default false;
alter table gear add column if not exists incomplete_note text;
