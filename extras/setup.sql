-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
create table if not exists public.planner_docs (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  j text not null,
  t bigint not null default 0,
  primary key (user_id, id)
);
alter table public.planner_docs enable row level security;
drop policy if exists "own docs" on public.planner_docs;
create policy "own docs" on public.planner_docs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
alter publication supabase_realtime add table public.planner_docs;
-- Newer Supabase projects don't expose new tables to the API automatically:
grant select, insert, update, delete on public.planner_docs to authenticated;
